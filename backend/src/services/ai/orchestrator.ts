import { ConversationState, ProblemCategory, SYSTEM_PROMPTS } from "../../config/prompts";
import { prisma } from "../../db/client";
import { logger } from "../../utils/logger";
import { detectPromptInjection, redactSensitiveText } from "../../utils/sanitize";
import { memoryService } from "../memory/memoryService";
import { searchService } from "../search/searchService";
import { createLLMProvider } from "./llmProvider";
import { ConversationContextData, LLMProvider } from "./types";

export class ConversationOrchestrator {
  private providerOverride?: LLMProvider;

  constructor(providerOverride?: LLMProvider) {
    this.providerOverride = providerOverride;
  }

  async handleUserMessage(params: {
    userId: string;
    conversationId: string;
    userMessage: string;
  }): Promise<{ replyText: string; state: ConversationState; category: ProblemCategory }> {
    const { userId, conversationId, userMessage } = params;

    const conversation = await prisma.conversation.findUniqueOrThrow({
      where: { id: conversationId },
      include: {
        messages: { orderBy: { createdAt: "asc" }, take: 20 },
      },
    });

    // Guard against prompt injection attempts
    if (detectPromptInjection(userMessage)) {
      logger.warn("Prompt injection attempt detected", { conversationId });
      const safeReply =
        "I'm here to help solve your real-world problem. Tell me what challenge you're facing and I'll guide you step by step.";
      await prisma.message.create({
        data: {
          conversationId,
          sender: "AI",
          content: safeReply,
          deliveryStatus: "sent",
        },
      });
      return {
        replyText: safeReply,
        state: conversation.currentState as ConversationState,
        category: conversation.category as ProblemCategory,
      };
    }

    // Parse conversation short-term context
    let context: ConversationContextData = {
      questionsAsked: [],
      collectedFacts: {},
      turnCount: 0,
      lastQuestionKey: null,
    };
    try {
      context = { ...context, ...JSON.parse(conversation.contextJson || "{}") };
    } catch {
      // keep default
    }

    // Load 3-level memory
    const memSummary = await memoryService.getUserMemorySummary(userId);
    const longTermMemories = memSummary.longTerm.map((m) => m.content);
    const problemHistory = memSummary.problemHistory.map((p) => ({
      problemSummary: p.problemSummary,
      outcome: p.outcome,
    }));

    // Load optional admin-configured system prompt override & AI config
    const configs = await prisma.systemConfig.findMany({
      where: {
        key: { in: ["ai_provider", "ai_model", "system_prompt"] },
      },
    });
    const configMap = Object.fromEntries(configs.map((c) => [c.key, c.value]));

    const provider =
      this.providerOverride ||
      createLLMProvider({
        provider: configMap.ai_provider,
        model: configMap.ai_model,
      });

    const sanitizedUserMessage = redactSensitiveText(userMessage);

    const llmInput = {
      conversationId,
      userMessage: sanitizedUserMessage,
      currentState: conversation.currentState as ConversationState,
      currentCategory: conversation.category as ProblemCategory,
      problemSummary: conversation.problemSummary,
      context,
      recentMessages: conversation.messages.map((m) => ({
        sender: m.sender,
        content: m.content,
      })),
      longTermMemories,
      problemHistory,
      systemPromptOverride: configMap.system_prompt || SYSTEM_PROMPTS.orchestrator,
    };

    let result = await provider.generateTurn(llmInput);

    // Optional external search if requested by LLM
    if (result.output.needsSearch && result.output.searchQuery) {
      const searchRes = await searchService.search(result.output.searchQuery);
      result = await provider.generateTurn({
        ...llmInput,
        searchContext: searchRes.summary,
      });
    }

    const { output } = result;

    // Update short-term context
    const updatedQuestions = [...context.questionsAsked];
    if (output.questionAskedKey && !updatedQuestions.includes(output.questionAskedKey)) {
      updatedQuestions.push(output.questionAskedKey);
    }

    const updatedContext: ConversationContextData = {
      questionsAsked: updatedQuestions,
      collectedFacts: {
        ...context.collectedFacts,
        ...(output.extractedFacts || {}),
      },
      turnCount: context.turnCount + 1,
      lastQuestionKey: output.questionAskedKey,
    };

    // Determine final state (after PROVIDING_SOLUTION we move to FOLLOW_UP for next turn)
    const persistedState: ConversationState =
      output.nextState === "PROVIDING_SOLUTION" ? "FOLLOW_UP" : output.nextState;

    const conversationStatus =
      persistedState === "COMPLETED" ? "RESOLVED" : conversation.status;

    await prisma.conversation.update({
      where: { id: conversationId },
      data: {
        category: output.category,
        currentState: persistedState,
        problemSummary: output.problemSummary,
        status: conversationStatus,
        contextJson: JSON.stringify(updatedContext),
      },
    });

    // Save short-term memory snapshot
    await memoryService.saveMemory(
      userId,
      "SHORT_TERM",
      `[${output.category}] ${output.problemSummary}`
    );

    // Save long-term memory candidate if user consented
    if (output.longTermMemoryCandidate) {
      await memoryService.saveMemory(userId, "LONG_TERM", output.longTermMemoryCandidate);
    }

    // Save ProblemSolution if solution was generated
    if (output.solutionPayload) {
      await prisma.problemSolution.create({
        data: {
          conversationId,
          problemSummary: output.solutionPayload.problemSummary,
          solution: output.solutionPayload.recommendedSolution,
          actionPlan: JSON.stringify(output.solutionPayload.actionPlan),
          outcome: "PENDING",
        },
      });
    }

    // Record AI usage
    await prisma.aiUsageLog.create({
      data: {
        conversationId,
        provider: result.provider,
        model: result.model,
        promptTokens: result.promptTokens,
        completionTokens: result.completionTokens,
        estimatedCostUsd: result.estimatedCostUsd,
        latencyMs: result.latencyMs,
      },
    });

    // Save AI message
    await prisma.message.create({
      data: {
        conversationId,
        sender: "AI",
        content: output.replyText,
        messageType: "text",
        deliveryStatus: "sent",
      },
    });

    return {
      replyText: output.replyText,
      state: persistedState,
      category: output.category,
    };
  }
}

export const orchestrator = new ConversationOrchestrator();
