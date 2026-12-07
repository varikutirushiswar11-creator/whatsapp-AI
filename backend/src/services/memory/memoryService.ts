import { prisma } from "../../db/client";
import { containsSensitiveCredential, redactSensitiveText } from "../../utils/sanitize";

export type MemoryType = "SHORT_TERM" | "LONG_TERM" | "PROBLEM_HISTORY";

export class MemoryService {
  async getUserMemorySummary(userId: string) {
    const memories = await prisma.conversationMemory.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 30,
    });

    const solutions = await prisma.problemSolution.findMany({
      where: { conversation: { userId } },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    return {
      shortTerm: memories.filter((m) => m.memoryType === "SHORT_TERM"),
      longTerm: memories.filter((m) => m.memoryType === "LONG_TERM"),
      problemHistory: solutions.map((s) => ({
        id: s.id,
        problemSummary: s.problemSummary,
        outcome: s.outcome,
        createdAt: s.createdAt,
      })),
    };
  }

  async saveMemory(userId: string, memoryType: MemoryType, rawContent: string): Promise<boolean> {
    const cleaned = redactSensitiveText(rawContent).trim();
    if (!cleaned || containsSensitiveCredential(rawContent)) {
      // Never store passwords, OTPs, or payment credentials
      if (cleaned.includes("[REDACTED_")) {
        return false;
      }
    }

    if (memoryType === "LONG_TERM") {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user || user.consentStatus !== "GRANTED") {
        return false;
      }
    }

    await prisma.conversationMemory.create({
      data: {
        userId,
        memoryType,
        content: cleaned,
      },
    });
    return true;
  }

  async updateMemory(userId: string, memoryId: string, newContent: string) {
    const cleaned = redactSensitiveText(newContent).trim();
    return prisma.conversationMemory.updateMany({
      where: { id: memoryId, userId },
      data: { content: cleaned },
    });
  }

  async deleteMemory(userId: string, memoryId?: string) {
    if (memoryId) {
      return prisma.conversationMemory.deleteMany({
        where: { id: memoryId, userId },
      });
    }
    return prisma.conversationMemory.deleteMany({ where: { userId } });
  }

  async deleteAllUserData(userId: string) {
    await prisma.$transaction([
      prisma.conversationMemory.deleteMany({ where: { userId } }),
      prisma.conversation.deleteMany({ where: { userId } }),
      prisma.user.update({
        where: { id: userId },
        data: {
          displayName: null,
          preferences: "{}",
          consentStatus: "REVOKED",
        },
      }),
    ]);
  }
}

export const memoryService = new MemoryService();
