import { ConversationState, ProblemCategory } from "../../config/prompts";

export interface ConversationContextData {
  questionsAsked: string[];
  collectedFacts: Record<string, string>;
  turnCount: number;
  awaitingConsent?: boolean;
  lastQuestionKey?: string | null;
}

export interface SolutionPayload {
  problemSummary: string;
  rootCauses: string[];
  recommendedSolution: string;
  actionPlan: string[];
  resources: string[];
  estimatedEffort: string;
  risksAndLimitations: string[];
  alternatives: string[];
  verifiedFacts: string[];
  assumptions: string[];
  followUpQuestion: string;
}

export interface OrchestratorLLMOutput {
  nextState: ConversationState;
  category: ProblemCategory;
  problemSummary: string;
  needsSearch: boolean;
  searchQuery: string | null;
  questionAskedKey: string | null;
  extractedFacts: Record<string, string>;
  longTermMemoryCandidate: string | null;
  replyText: string;
  solutionPayload: SolutionPayload | null;
}

export interface LLMCompletionResult {
  output: OrchestratorLLMOutput;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  provider: string;
  model: string;
}

export interface OrchestratorInput {
  conversationId: string;
  userMessage: string;
  currentState: ConversationState;
  currentCategory: ProblemCategory;
  problemSummary: string | null;
  context: ConversationContextData;
  recentMessages: Array<{ sender: string; content: string }>;
  longTermMemories: string[];
  problemHistory: Array<{ problemSummary: string; outcome: string }>;
  searchContext?: string;
  systemPromptOverride?: string;
}

export interface LLMProvider {
  readonly name: string;
  generateTurn(input: OrchestratorInput): Promise<LLMCompletionResult>;
}
