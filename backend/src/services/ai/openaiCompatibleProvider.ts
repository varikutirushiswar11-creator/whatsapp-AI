import { env } from "../../config/env";
import { CATEGORY_LABELS, SYSTEM_PROMPTS } from "../../config/prompts";
import { LLMCompletionResult, LLMProvider, OrchestratorInput, OrchestratorLLMOutput } from "./types";

interface OpenAIConfig {
  providerName: string;
  model: string;
  apiKey: string;
  baseUrl: string;
}

export class OpenAICompatibleProvider implements LLMProvider {
  readonly name: string;
  private readonly model: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(config: OpenAIConfig) {
    this.name = config.providerName;
    this.model = config.model;
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
  }

  async generateTurn(input: OrchestratorInput): Promise<LLMCompletionResult> {
    const start = Date.now();
    const systemPrompt = input.systemPromptOverride || SYSTEM_PROMPTS.orchestrator;

    const contextSummary = {
      currentState: input.currentState,
      currentCategory: input.currentCategory,
      categoryLabel: CATEGORY_LABELS[input.currentCategory] || "General",
      problemSummary: input.problemSummary,
      questionsAlreadyAsked: input.context.questionsAsked,
      collectedFacts: input.context.collectedFacts,
      longTermMemories: input.longTermMemories,
      pastProblemHistory: input.problemHistory,
      externalSearchContext: input.searchContext || null,
    };

    const messages = [
      { role: "system", content: systemPrompt },
      {
        role: "system",
        content: `CONVERSATION_CONTEXT_JSON:\n${JSON.stringify(contextSummary, null, 2)}`,
      },
      ...input.recentMessages.slice(-12).map((m) => ({
        role: m.sender === "USER" ? "user" : "assistant",
        content: m.content,
      })),
      { role: "user", content: input.userMessage },
    ];

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        temperature: env.aiTemperature,
        max_tokens: env.aiMaxTokens,
        response_format: { type: "json_object" },
        messages,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`LLM API error (${response.status}): ${errorText.slice(0, 300)}`);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    const rawContent = data.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error("LLM returned empty response");
    }

    const parsed = JSON.parse(rawContent) as OrchestratorLLMOutput;
    const promptTokens = data.usage?.prompt_tokens || 0;
    const completionTokens = data.usage?.completion_tokens || 0;
    const estimatedCostUsd = Number(
      ((promptTokens * 0.00015 + completionTokens * 0.0006) / 1000).toFixed(6)
    );

    return {
      output: parsed,
      promptTokens,
      completionTokens,
      estimatedCostUsd,
      latencyMs: Date.now() - start,
      provider: this.name,
      model: this.model,
    };
  }
}
