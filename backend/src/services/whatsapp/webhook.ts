import crypto from "crypto";
import { Request, Response, Router } from "express";
import { z } from "zod";
import { env } from "../../config/env";
import { prisma } from "../../db/client";
import { logger } from "../../utils/logger";
import { maskPhoneNumber, redactSensitiveText } from "../../utils/sanitize";
import { orchestrator } from "../ai/orchestrator";
import { whatsappClient } from "./client";
import { handleCommandOrGreeting } from "./commands";
import { verifyWhatsAppSignature } from "./signature";

export const webhookRouter = Router();

// GET /webhook/whatsapp — Meta Webhook Verification
webhookRouter.get("/whatsapp", (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === env.whatsappVerifyToken && challenge) {
    logger.info("WhatsApp webhook verified successfully");
    res.status(200).send(String(challenge));
    return;
  }

  logger.warn("WhatsApp webhook verification failed");
  res.status(403).json({ error: "Verification failed" });
});

async function processIncomingTextMessage(params: {
  whatsappId: string;
  displayName?: string;
  text: string;
  whatsappMessageId?: string;
}) {
  const { whatsappId, displayName, text, whatsappMessageId } = params;

  // Find or create user
  const user = await prisma.user.upsert({
    where: { whatsappId },
    update: displayName ? { displayName } : {},
    create: {
      whatsappId,
      displayName: displayName || null,
      consentStatus: "PENDING",
    },
  });

  // Find active or paused conversation, or create a new one
  let conversation = await prisma.conversation.findFirst({
    where: { userId: user.id, status: { in: ["ACTIVE", "PAUSED", "STOPPED"] } },
    orderBy: { updatedAt: "desc" },
  });

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: {
        userId: user.id,
        category: "GENERAL",
        currentState: "GREETING",
        status: "ACTIVE",
        contextJson: JSON.stringify({
          questionsAsked: [],
          collectedFacts: {},
          turnCount: 0,
          lastQuestionKey: null,
        }),
      },
    });
  }

  // Record incoming user message (redacting any accidental OTP/card/password)
  const safeContent = redactSensitiveText(text);
  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      sender: "USER",
      content: safeContent,
      messageType: "text",
      whatsappMessageId: whatsappMessageId || null,
      deliveryStatus: "received",
    },
  });

  // If conversation was stopped and user didn't send /continue or /reset, gently inform them
  const lower = text.trim().toLowerCase();
  if (
    conversation.status === "STOPPED" &&
    lower !== "/continue" &&
    lower !== "/reset" &&
    lower !== "/help"
  ) {
    const reply =
      "Your previous conversation is paused. Send /continue to resume or /reset to start a new problem.";
    await whatsappClient.sendTextMessage(whatsappId, reply);
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        sender: "AI",
        content: reply,
        deliveryStatus: "sent",
      },
    });
    return { replyText: reply, conversationId: conversation.id, state: conversation.currentState };
  }

  // Handle commands & greetings
  const cmdResult = await handleCommandOrGreeting({
    userId: user.id,
    conversationId: conversation.id,
    currentState: conversation.currentState,
    currentCategory: conversation.category,
    problemSummary: conversation.problemSummary,
    contextJson: conversation.contextJson,
    text,
  });

  if (cmdResult.handled && cmdResult.replyText) {
    await whatsappClient.sendTextMessage(whatsappId, cmdResult.replyText);
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        sender: "AI",
        content: cmdResult.replyText,
        deliveryStatus: "sent",
      },
    });
    return {
      replyText: cmdResult.replyText,
      conversationId: conversation.id,
      state: conversation.currentState,
    };
  }

  // Run AI Orchestrator
  const aiResult = await orchestrator.handleUserMessage({
    userId: user.id,
    conversationId: conversation.id,
    userMessage: text,
  });

  await whatsappClient.sendTextMessage(whatsappId, aiResult.replyText);

  return {
    replyText: aiResult.replyText,
    conversationId: conversation.id,
    state: aiResult.state,
    category: aiResult.category,
  };
}

// POST /webhook/whatsapp — Official Meta Cloud API Webhook Receiver
webhookRouter.post("/whatsapp", async (req: Request, res: Response) => {
  // Verify signature when appSecret is configured or in live mode
  if (env.whatsappMode === "live" || env.whatsappAppSecret) {
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody || JSON.stringify(req.body);
    const sig = req.header("x-hub-signature-256");
    if (!verifyWhatsAppSignature(rawBody, sig, env.whatsappAppSecret)) {
      logger.warn("Invalid WhatsApp webhook signature");
      res.status(401).json({ error: "Invalid signature" });
      return;
    }
  }

  // Acknowledge receipt quickly as required by Meta Cloud API
  res.status(200).json({ status: "received" });

  try {
    const body = req.body as {
      entry?: Array<{
        changes?: Array<{
          value?: {
            contacts?: Array<{ wa_id: string; profile?: { name?: string } }>;
            messages?: Array<{
              id: string;
              from: string;
              type: string;
              text?: { body: string };
            }>;
            statuses?: Array<{
              id: string;
              status: string;
            }>;
          };
        }>;
      }>;
    };

    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        const value = change.value;
        if (!value) continue;

        // 1. Handle delivery status updates
        for (const st of value.statuses || []) {
          await prisma.message.updateMany({
            where: { whatsappMessageId: st.id },
            data: { deliveryStatus: st.status },
          });
        }

        // 2. Handle incoming messages with deduplication
        for (const msg of value.messages || []) {
          const eventId = msg.id;
          const existing = await prisma.webhookEvent.findUnique({
            where: { eventId },
          });
          if (existing) {
            logger.info("Duplicate webhook event ignored", { eventId });
            continue;
          }

          const payloadHash = crypto
            .createHash("sha256")
            .update(JSON.stringify(msg))
            .digest("hex");

          await prisma.webhookEvent.create({
            data: {
              eventId,
              status: "RECEIVED",
              payloadHash,
            },
          });

          try {
            if (msg.type === "text" && msg.text?.body) {
              const contact = value.contacts?.find((c) => c.wa_id === msg.from);
              await processIncomingTextMessage({
                whatsappId: msg.from,
                displayName: contact?.profile?.name,
                text: msg.text.body,
                whatsappMessageId: msg.id,
              });
            } else {
              // Future extension: images & documents
              await whatsappClient.sendTextMessage(
                msg.from,
                `Thanks! Right now I support text messages. Image and document analysis (${msg.type}) is coming soon — please describe your question in text and I'll help right away.`
              );
            }

            await prisma.webhookEvent.update({
              where: { eventId },
              data: { status: "PROCESSED", processedAt: new Date() },
            });
          } catch (err) {
            await prisma.webhookEvent.update({
              where: { eventId },
              data: { status: "FAILED", processedAt: new Date() },
            });
            await prisma.errorLog.create({
              data: {
                source: "whatsapp_webhook",
                message: err instanceof Error ? err.message : String(err),
                details: JSON.stringify({ eventId, from: maskPhoneNumber(msg.from) }),
              },
            });
          }
        }
      }
    }
  } catch (err) {
    logger.error("Webhook processing error", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

// Local WhatsApp Simulator endpoint (for dev & Admin Dashboard Simulator)
const simulatorSchema = z.object({
  whatsappId: z.string().min(5).max(32),
  displayName: z.string().max(80).optional(),
  text: z.string().min(1).max(4000),
});

export async function handleSimulatorMessage(req: Request, res: Response) {
  const parsed = simulatorSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", issues: parsed.error.issues });
    return;
  }

  try {
    const result = await processIncomingTextMessage(parsed.data);
    res.json(result);
  } catch (err) {
    logger.error("Simulator error", {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: "Failed to process message" });
  }
}
