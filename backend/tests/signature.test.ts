import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { verifyWhatsAppSignature } from "../src/services/whatsapp/signature";

describe("verifyWhatsAppSignature", () => {
  const secret = "test-app-secret";
  const payload = JSON.stringify({ object: "whatsapp_business_account" });

  it("accepts a valid sha256 signature", () => {
    const hash = crypto.createHmac("sha256", secret).update(payload).digest("hex");
    expect(verifyWhatsAppSignature(payload, `sha256=${hash}`, secret)).toBe(true);
  });

  it("rejects an invalid signature", () => {
    expect(verifyWhatsAppSignature(payload, "sha256=deadbeef", secret)).toBe(false);
  });

  it("rejects when appSecret is empty", () => {
    const hash = crypto.createHmac("sha256", secret).update(payload).digest("hex");
    expect(verifyWhatsAppSignature(payload, `sha256=${hash}`, "")).toBe(false);
  });
});
