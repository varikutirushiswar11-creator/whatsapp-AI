import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/db/client";
import { handleCommandOrGreeting } from "../src/services/whatsapp/commands";

describe("WhatsApp commands and greetings", () => {
  let userId: string;
  let conversationId: string;

  beforeEach(async () => {
    await prisma.message.deleteMany();
    await prisma.problemSolution.deleteMany();
    await prisma.conversationMemory.deleteMany();
    await prisma.conversation.deleteMany();
    await prisma.user.deleteMany();

    const user = await prisma.user.create({
      data: { whatsappId: "919999000001", consentStatus: "PENDING" },
    });
    userId = user.id;

    const conv = await prisma.conversation.create({
      data: {
        userId,
        category: "CAREER_JOBS",
        currentState: "GREETING",
        status: "ACTIVE",
        contextJson: JSON.stringify({
          questionsAsked: ["qualification"],
          collectedFacts: { qualification: "Diploma CS" },
          turnCount: 1,
        }),
      },
    });
    conversationId = conv.id;
  });

  it("greets user on 'Hi' in GREETING state", async () => {
    const res = await handleCommandOrGreeting({
      userId,
      conversationId,
      currentState: "GREETING",
      currentCategory: "GENERAL",
      problemSummary: null,
      contextJson: "{}",
      text: "Hi",
    });
    expect(res.handled).toBe(true);
    expect(res.replyText).toContain("LifeSolve AI");
  });

  it("handles /help, /summary, /stop, /continue, and natural reset", async () => {
    const help = await handleCommandOrGreeting({
      userId,
      conversationId,
      currentState: "ASKING_QUESTIONS",
      currentCategory: "CAREER_JOBS",
      problemSummary: "Career guidance",
      contextJson: JSON.stringify({ collectedFacts: { qualification: "Diploma CS" } }),
      text: "/help",
    });
    expect(help.handled).toBe(true);
    expect(help.replyText).toContain("/reset");

    const summary = await handleCommandOrGreeting({
      userId,
      conversationId,
      currentState: "ASKING_QUESTIONS",
      currentCategory: "CAREER_JOBS",
      problemSummary: "Career guidance",
      contextJson: JSON.stringify({ collectedFacts: { qualification: "Diploma CS" } }),
      text: "/summary",
    });
    expect(summary.replyText).toContain("Diploma CS");

    const stop = await handleCommandOrGreeting({
      userId,
      conversationId,
      currentState: "ASKING_QUESTIONS",
      currentCategory: "CAREER_JOBS",
      problemSummary: "Career guidance",
      contextJson: "{}",
      text: "/stop",
    });
    expect(stop.handled).toBe(true);

    const cont = await handleCommandOrGreeting({
      userId,
      conversationId,
      currentState: "ASKING_QUESTIONS",
      currentCategory: "CAREER_JOBS",
      problemSummary: "Career guidance",
      contextJson: "{}",
      text: "/continue",
    });
    expect(cont.replyText).toContain("Resuming");

    const natReset = await handleCommandOrGreeting({
      userId,
      conversationId,
      currentState: "ASKING_QUESTIONS",
      currentCategory: "CAREER_JOBS",
      problemSummary: "Career guidance",
      contextJson: "{}",
      text: "Forget this problem and help me with something else.",
    });
    expect(natReset.handled).toBe(true);
    expect(natReset.replyText).toContain("fresh conversation");
  });
});
