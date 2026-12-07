import bcrypt from "bcryptjs";
import { Request, Response, Router } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { CATEGORY_LABELS, SYSTEM_PROMPTS } from "../config/prompts";
import { env } from "../config/env";
import { prisma } from "../db/client";
import { requireAdminAuth } from "../middleware/auth";
import { memoryService } from "../services/memory/memoryService";
import { whatsappClient } from "../services/whatsapp/client";
import { handleSimulatorMessage } from "../services/whatsapp/webhook";
import { maskPhoneNumber } from "../utils/sanitize";

export const adminRouter = Router();

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

adminRouter.post("/login", async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Username and password are required" });
    return;
  }

  const { username, password } = parsed.data;
  if (username !== env.adminUsername) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  let valid = false;
  if (env.adminPasswordHash) {
    valid = await bcrypt.compare(password, env.adminPasswordHash);
  } else {
    valid = password === env.adminPassword;
  }

  if (!valid) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = jwt.sign({ username, role: "admin" }, env.jwtSecret, {
    expiresIn: "12h",
  });
  res.json({ token, username });
});

// All routes below require admin JWT
adminRouter.use(requireAdminAuth);

// Overview metrics & charts
adminRouter.get("/overview", async (_req: Request, res: Response) => {
  const [
    totalUsers,
    activeConversations,
    totalMessages,
    problemsSolved,
    unresolvedConversations,
    usageAgg,
    recentUsage,
    recentConversations,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.conversation.count({ where: { status: "ACTIVE" } }),
    prisma.message.count(),
    prisma.problemSolution.count(),
    prisma.conversation.count({
      where: { status: { in: ["ACTIVE", "PAUSED"] }, currentState: { not: "COMPLETED" } },
    }),
    prisma.aiUsageLog.aggregate({
      _sum: { promptTokens: true, completionTokens: true, estimatedCostUsd: true },
      _count: { id: true },
    }),
    prisma.aiUsageLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 14,
      select: {
        createdAt: true,
        promptTokens: true,
        completionTokens: true,
        estimatedCostUsd: true,
      },
    }),
    prisma.conversation.findMany({
      orderBy: { updatedAt: "desc" },
      take: 8,
      include: {
        user: { select: { whatsappId: true, displayName: true } },
        _count: { select: { messages: true } },
      },
    }),
  ]);

  const categoryCounts = await prisma.conversation.groupBy({
    by: ["category"],
    _count: { id: true },
  });

  res.json({
    metrics: {
      totalUsers,
      activeConversations,
      totalMessages,
      problemsSolved,
      unresolvedConversations,
      totalAiCalls: usageAgg._count.id,
      totalTokens:
        (usageAgg._sum.promptTokens || 0) + (usageAgg._sum.completionTokens || 0),
      totalEstimatedCostUsd: Number((usageAgg._sum.estimatedCostUsd || 0).toFixed(4)),
    },
    whatsappStatus: whatsappClient.getStatus(),
    aiConfig: {
      provider: env.aiProvider,
      model: env.aiModel,
    },
    categoryBreakdown: categoryCounts.map((c) => ({
      category: c.category,
      label: CATEGORY_LABELS[c.category as keyof typeof CATEGORY_LABELS] || c.category,
      count: c._count.id,
    })),
    recentUsage,
    recentActivity: recentConversations.map((c) => ({
      id: c.id,
      userLabel: c.user.displayName || maskPhoneNumber(c.user.whatsappId),
      category: c.category,
      state: c.currentState,
      status: c.status,
      problemSummary: c.problemSummary,
      messageCount: c._count.messages,
      updatedAt: c.updatedAt,
    })),
  });
});

// Conversation list & search
adminRouter.get("/conversations", async (req: Request, res: Response) => {
  const search = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const status = typeof req.query.status === "string" ? req.query.status : undefined;

  const conversations = await prisma.conversation.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { problemSummary: { contains: search } },
              { category: { contains: search } },
            ],
          }
        : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
    include: {
      user: { select: { id: true, whatsappId: true, displayName: true, consentStatus: true } },
      solutions: { orderBy: { createdAt: "desc" }, take: 1 },
      _count: { select: { messages: true } },
    },
  });

  res.json({
    conversations: conversations.map((c) => {
      let questionsAsked: string[] = [];
      try {
        questionsAsked = JSON.parse(c.contextJson || "{}").questionsAsked || [];
      } catch {
        questionsAsked = [];
      }
      return {
        id: c.id,
        userId: c.user.id,
        userMasked: maskPhoneNumber(c.user.whatsappId),
        displayName: c.user.displayName,
        consentStatus: c.user.consentStatus,
        category: c.category,
        currentState: c.currentState,
        status: c.status,
        problemSummary: c.problemSummary,
        questionsAsked,
        messageCount: c._count.messages,
        latestSolution: c.solutions[0] || null,
        updatedAt: c.updatedAt,
      };
    }),
  });
});

// Conversation detail (privacy-protected by default)
adminRouter.get("/conversations/:id", async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const conv = await prisma.conversation.findUnique({
    where: { id },
    include: {
      user: true,
      messages: { orderBy: { createdAt: "asc" } },
      solutions: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const canViewTranscript =
    env.allowAdminTranscriptView || conv.user.consentStatus === "GRANTED";

  let context = { questionsAsked: [] as string[], collectedFacts: {} as Record<string, string> };
  try {
    context = { ...context, ...JSON.parse(conv.contextJson || "{}") };
  } catch {
    // ignore
  }

  res.json({
    id: conv.id,
    userMasked: maskPhoneNumber(conv.user.whatsappId),
    consentStatus: conv.user.consentStatus,
    transcriptProtected: !canViewTranscript,
    category: conv.category,
    currentState: conv.currentState,
    status: conv.status,
    problemSummary: conv.problemSummary,
    questionsAsked: context.questionsAsked,
    solutions: conv.solutions,
    messages: conv.messages.map((m) => ({
      id: m.id,
      sender: m.sender,
      content:
        canViewTranscript || m.sender !== "USER"
          ? m.content
          : "[User message hidden for privacy — user has not granted transcript access]",
      deliveryStatus: m.deliveryStatus,
      createdAt: m.createdAt,
    })),
  });
});

// Update conversation status
adminRouter.patch("/conversations/:id", async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const { status } = req.body as { status?: string };
  if (!status || !["ACTIVE", "PAUSED", "RESOLVED", "STOPPED"].includes(status)) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }
  const updated = await prisma.conversation.update({
    where: { id },
    data: { status },
  });
  res.json(updated);
});

// User management
adminRouter.get("/users", async (_req: Request, res: Response) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      _count: { select: { conversations: true, memories: true } },
    },
  });
  res.json({
    users: users.map((u) => ({
      id: u.id,
      whatsappMasked: maskPhoneNumber(u.whatsappId),
      displayName: u.displayName,
      consentStatus: u.consentStatus,
      conversationCount: u._count.conversations,
      memoryCount: u._count.memories,
      createdAt: u.createdAt,
    })),
  });
});

adminRouter.delete("/users/:id/data", async (req: Request, res: Response) => {
  const id = String(req.params.id);
  await memoryService.deleteAllUserData(id);
  res.json({ success: true });
});

// AI, Prompt & Category configuration
adminRouter.get("/config", async (_req: Request, res: Response) => {
  const rows = await prisma.systemConfig.findMany();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));

  res.json({
    aiProvider: map.ai_provider || env.aiProvider,
    aiModel: map.ai_model || env.aiModel,
    systemPrompt: map.system_prompt || SYSTEM_PROMPTS.orchestrator,
    categories: Object.entries(CATEGORY_LABELS).map(([key, label]) => ({
      key,
      label,
      enabled: map[`cat_${key}`] !== "false",
    })),
    dataRetentionDays: env.dataRetentionDays,
    allowAdminTranscriptView: env.allowAdminTranscriptView,
  });
});

adminRouter.put("/config", async (req: Request, res: Response) => {
  const { aiProvider, aiModel, systemPrompt, categories } = req.body as {
    aiProvider?: string;
    aiModel?: string;
    systemPrompt?: string;
    categories?: Array<{ key: string; enabled: boolean }>;
  };

  const upserts: Array<{ key: string; value: string }> = [];
  if (aiProvider) upserts.push({ key: "ai_provider", value: aiProvider });
  if (aiModel) upserts.push({ key: "ai_model", value: aiModel });
  if (systemPrompt) upserts.push({ key: "system_prompt", value: systemPrompt });
  if (Array.isArray(categories)) {
    for (const c of categories) {
      upserts.push({ key: `cat_${c.key}`, value: String(c.enabled) });
    }
  }

  for (const item of upserts) {
    await prisma.systemConfig.upsert({
      where: { key: item.key },
      update: { value: item.value },
      create: { key: item.key, value: item.value },
    });
  }

  res.json({ success: true });
});

// Error & Webhook logs
adminRouter.get("/logs", async (_req: Request, res: Response) => {
  const [errors, webhooks] = await Promise.all([
    prisma.errorLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.webhookEvent.findMany({ orderBy: { receivedAt: "desc" }, take: 50 }),
  ]);
  res.json({ errors, webhooks });
});

// Built-in WhatsApp Simulator for testing
adminRouter.post("/simulator", handleSimulatorMessage);
