import { env } from "../../config/env";
import { logger } from "../../utils/logger";
import { MockLLMProvider } from "./mockProvider";
import { OpenAICompatibleProvider } from "./openaiCompatibleProvider";
import { LLMProvider } from "./types";

export function createLLMProvider(override?: {
  provider?: string;
  model?: string;
  apiKey?: string;
  baseUrl?: string;
}): LLMProvider {
  const provider = (override?.provider || env.aiProvider).toLowerCase();
  const model = override?.model || env.aiModel;
  const apiKey = override?.apiKey || env.aiApiKey;
  const baseUrl = override?.baseUrl || env.aiBaseUrl;

  if (provider === "mock" || !apiKey) {
    if (provider !== "mock" && !apiKey) {
      logger.warn("AI_API_KEY missing; falling back to local mock AI provider", {
        configuredProvider: provider,
      });
    }
    return new MockLLMProvider(model);
  }

  return new OpenAICompatibleProvider({
    providerName: provider,
    model,
    apiKey,
    baseUrl,
  });
}
