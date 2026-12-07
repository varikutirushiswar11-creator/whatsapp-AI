import { CATEGORY_LABELS, ProblemCategory } from "../../config/prompts";
import { prisma } from "../../db/client";
import { memoryService } from "../memory/memoryService";

export interface CommandResult {
  handled: boolean;
  replyText?: string;
  shouldRunAI?: boolean;
  overrideUserMessage?: string;
}

const WELCOME_MESSAGE = `Welcome to *LifeSolve AI*! I'm your personal problem-solving assistant.

I can help you work through:
- Career guidance & job searching
- Education & exam preparation
- Programming & tech troubleshooting
- Finance, budgeting & business planning
- Productivity, travel & daily decisions

Just describe the problem you're facing, and I'll ask a few focused questions to build a practical, step-by-step plan.

Commands: /help | /summary | /reset | /stop | /continue | /memory`;

const HELP_MESSAGE = `*LifeSolve AI — Available Commands*

- */help* — Show this help guide
- */reset* — Start a fresh problem-solving conversation
- */summary* — View a summary of your current problem & facts collected
- */stop* — Pause the current conversation
- */continue* — Resume your paused conversation
- */memory* — View or manage your saved preferences
- */forget* — Delete your saved personal memory
- */consent yes* or */consent no* — Allow or revoke long-term preference memory

You can also just say things naturally like: _"Forget this problem and help me with something else."_`;

const NATURAL_RESET_PATTERN =
  /^(?:forget this problem(?:\s+and\s+help me with something else)?|start over|new topic|change topic|reset problem)[.!]*$/i;

const GREETING_PATTERN = /^(?:hi|hello|hey|hii|namaste|good morning|good evening)[!.\s]*$/i;

export async function handleCommandOrGreeting(params: {
  userId: string;
  conversationId: string;
  currentState: string;
  currentCategory: string;
  problemSummary: string | null;
  contextJson: string;
  text: string;
}): Promise<CommandResult> {
  const trimmed = params.text.trim();
  const lower = trimmed.toLowerCase();

  if (lower === "/help") {
    return { handled: true, replyText: HELP_MESSAGE };
  }

  if (lower === "/reset" || NATURAL_RESET_PATTERN.test(trimmed)) {
    await prisma.conversation.update({
      where: { id: params.conversationId },
      data: {
        status: "STOPPED",
      },
    });
    await prisma.conversation.create({
      data: {
        userId: params.userId,
        category: "GENERAL",
        currentState: "UNDERSTANDING_PROBLEM",
        status: "ACTIVE",
        contextJson: JSON.stringify({
          questionsAsked: [],
          collectedFacts: {},
          turnCount: 0,
          lastQuestionKey: null,
        }),
      },
    });
    return {
      handled: true,
      replyText:
        "Got it — we've started a fresh conversation. Tell me about the new problem you'd like to solve.",
    };
  }

  if (lower === "/stop") {
    await prisma.conversation.update({
      where: { id: params.conversationId },
      data: { status: "STOPPED" },
    });
    return {
      handled: true,
      replyText:
        "Conversation paused. Send /continue whenever you want to pick up where we left off, or /reset to start a new topic.",
    };
  }

  if (lower === "/continue") {
    await prisma.conversation.update({
      where: { id: params.conversationId },
      data: { status: "ACTIVE" },
    });
    const summaryText = params.problemSummary
      ? `Resuming your conversation about: *${params.problemSummary}*.\n\nWhat would you like to share next?`
      : "Resuming our conversation. Tell me what you'd like to work on.";
    return { handled: true, replyText: summaryText };
  }

  if (lower === "/summary") {
    let facts: Record<string, string> = {};
    try {
      const parsed = JSON.parse(params.contextJson || "{}");
      facts = parsed.collectedFacts || {};
    } catch {
      facts = {};
    }
    const label =
      CATEGORY_LABELS[params.currentCategory as ProblemCategory] || params.currentCategory;
    const factLines = Object.entries(facts).map(
      ([k, v]) => `- ${k.replace(/_/g, " ")}: ${v}`
    );
    const reply = [
      `*Current Conversation Summary*`,
      `- Category: ${label}`,
      `- Stage: ${params.currentState}`,
      `- Problem: ${params.problemSummary || "Not defined yet"}`,
      factLines.length ? `\n*Facts Collected:*\n${factLines.join("\n")}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return { handled: true, replyText: reply };
  }

  if (lower === "/consent yes") {
    await prisma.user.update({
      where: { id: params.userId },
      data: { consentStatus: "GRANTED" },
    });
    return {
      handled: true,
      replyText:
        "Thank you! Long-term memory is now enabled. I'll remember your helpful preferences across sessions (never passwords or OTPs). Send /memory anytime to view or /forget to erase.",
    };
  }

  if (lower === "/consent no") {
    await prisma.user.update({
      where: { id: params.userId },
      data: { consentStatus: "REVOKED" },
    });
    return {
      handled: true,
      replyText:
        "Understood. Long-term memory is disabled; I will only use context from your current active session.",
    };
  }

  if (lower === "/memory") {
    const mem = await memoryService.getUserMemorySummary(params.userId);
    const lt = mem.longTerm.map((m, i) => `${i + 1}. ${m.content}`);
    const hist = mem.problemHistory.map(
      (h, i) => `${i + 1}. ${h.problemSummary} (${h.outcome})`
    );
    const reply = [
      `*Your Saved Memory*`,
      lt.length ? `\n*Preferences & Context:*\n${lt.join("\n")}` : "\nNo long-term preferences saved.",
      hist.length ? `\n*Past Problems:*\n${hist.join("\n")}` : "",
      `\nSend */forget* to delete all saved memory, or */consent yes* to allow saving preferences.`,
    ]
      .filter(Boolean)
      .join("\n");
    return { handled: true, replyText: reply };
  }

  if (lower === "/forget") {
    await memoryService.deleteMemory(params.userId);
    return {
      handled: true,
      replyText: "All your saved conversation memory has been deleted.",
    };
  }

  if (GREETING_PATTERN.test(trimmed) && params.currentState === "GREETING") {
    await prisma.conversation.update({
      where: { id: params.conversationId },
      data: { currentState: "UNDERSTANDING_PROBLEM" },
    });
    return { handled: true, replyText: WELCOME_MESSAGE };
  }

  return { handled: false, shouldRunAI: true };
}
