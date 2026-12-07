import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { env } from "../src/config/env";
import { prisma } from "../src/db/client";

const app = createApp();

describe("Webhook & Admin API integration", () => {
  beforeEach(async () => {
    await prisma.webhookEvent.deleteMany();
    await prisma.aiUsageLog.deleteMany();
    await prisma.message.deleteMany();
    await prisma.problemSolution.deleteMany();
    await prisma.conversationMemory.deleteMany();
    await prisma.conversation.deleteMany();
    await prisma.user.deleteMany();
  });

  it("verifies WhatsApp webhook challenge", async () => {
    const res = await request(app)
      .get("/webhook/whatsapp")
      .query({
        "hub.mode": "subscribe",
        "hub.verify_token": env.whatsappVerifyToken,
        "hub.challenge": "challenge_12345",
      });
    expect(res.status).toBe(200);
    expect(res.text).toBe("challenge_12345");
  });

  it("rejects invalid webhook verify token", async () => {
    const res = await request(app)
      .get("/webhook/whatsapp")
      .query({
        "hub.mode": "subscribe",
        "hub.verify_token": "wrong-token",
        "hub.challenge": "challenge_12345",
      });
    expect(res.status).toBe(403);
  });

  it("authenticates admin, runs simulator, and protects unconsented transcripts", async () => {
    const loginRes = await request(app)
      .post("/api/admin/login")
      .send({ username: env.adminUsername, password: env.adminPassword });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.token;
    expect(token).toBeTruthy();

    const simRes = await request(app)
      .post("/api/admin/simulator")
      .set("Authorization", `Bearer ${token}`)
      .send({ whatsappId: "919876543210", text: "Hi" });
    expect(simRes.status).toBe(200);
    expect(simRes.body.replyText).toContain("LifeSolve AI");

    const convId = simRes.body.conversationId;
    const detailRes = await request(app)
      .get(`/api/admin/conversations/${convId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.transcriptProtected).toBe(true);
    expect(detailRes.body.messages[0].content).toContain("hidden for privacy");
  });
});
