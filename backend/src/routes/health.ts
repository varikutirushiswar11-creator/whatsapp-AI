import { Router } from "express";
import { env } from "../config/env";
import { prisma } from "../db/client";
import { whatsappClient } from "../services/whatsapp/client";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: "ok",
      service: "lifesolve-ai-backend",
      aiProvider: env.aiProvider,
      whatsapp: whatsappClient.getStatus(),
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({ status: "error", database: "unreachable" });
  }
});
