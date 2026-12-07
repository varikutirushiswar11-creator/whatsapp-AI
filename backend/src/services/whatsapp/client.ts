import { env } from "../../config/env";
import { logger } from "../../utils/logger";
import { maskPhoneNumber } from "../../utils/sanitize";

export interface SendMessageResult {
  success: boolean;
  mode: "live" | "mock";
  whatsappMessageId?: string;
  error?: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class WhatsAppClient {
  private get isLive(): boolean {
    return (
      env.whatsappMode === "live" &&
      Boolean(env.whatsappPhoneNumberId) &&
      Boolean(env.whatsappAccessToken)
    );
  }

  getStatus() {
    return {
      mode: this.isLive ? "live" : "mock",
      configured: Boolean(env.whatsappPhoneNumberId && env.whatsappAccessToken),
      apiVersion: env.whatsappApiVersion,
      phoneNumberIdConfigured: Boolean(env.whatsappPhoneNumberId),
      webhookVerifyTokenConfigured: Boolean(env.whatsappVerifyToken),
      appSecretConfigured: Boolean(env.whatsappAppSecret),
    };
  }

  async sendTextMessage(to: string, body: string): Promise<SendMessageResult> {
    if (!this.isLive) {
      const mockId = `wamid.mock.${Date.now()}`;
      logger.info("WhatsApp mock outgoing message", {
        to: maskPhoneNumber(to),
        whatsappMessageId: mockId,
        length: body.length,
      });
      return { success: true, mode: "mock", whatsappMessageId: mockId };
    }

    const url = `https://graph.facebook.com/${env.whatsappApiVersion}/${env.whatsappPhoneNumberId}/messages`;
    const payload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "text",
      text: {
        preview_url: false,
        body: body.slice(0, 4096), // WhatsApp text limit
      },
    };

    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${env.whatsappAccessToken}`,
          },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          const data = (await res.json()) as {
            messages?: Array<{ id: string }>;
          };
          return {
            success: true,
            mode: "live",
            whatsappMessageId: data.messages?.[0]?.id,
          };
        }

        const errText = await res.text();
        // Retry only on rate limit (429) or server errors (5xx)
        if ((res.status === 429 || res.status >= 500) && attempt < maxAttempts) {
          await sleep(300 * Math.pow(2, attempt - 1));
          continue;
        }

        return {
          success: false,
          mode: "live",
          error: `WhatsApp API ${res.status}: ${errText.slice(0, 200)}`,
        };
      } catch (err) {
        if (attempt < maxAttempts) {
          await sleep(300 * Math.pow(2, attempt - 1));
          continue;
        }
        return {
          success: false,
          mode: "live",
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }

    return { success: false, mode: "live", error: "Max retry attempts reached" };
  }
}

export const whatsappClient = new WhatsAppClient();
