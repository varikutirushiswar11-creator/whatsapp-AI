import { CATEGORY_LABELS, ConversationState, ProblemCategory } from "../../config/prompts";
import {
  LLMCompletionResult,
  LLMProvider,
  OrchestratorInput,
  OrchestratorLLMOutput,
  SolutionPayload,
} from "./types";

interface QuestionSlot {
  key: string;
  question: string;
  extract: (msg: string) => string | null;
}

const CATEGORY_KEYWORDS: Array<{ category: ProblemCategory; keywords: RegExp }> = [
  {
    category: "CAREER_JOBS",
    keywords: /\b(career|job|resume|interview|salary|diploma|government job|private job|placement|hiring|work)\b/i,
  },
  {
    category: "EDUCATION_EXAMS",
    keywords: /\b(exam|study|syllabus|college|university|degree|gate|upsc|ssc|neet|jee|marks|course|learn)\b/i,
  },
  {
    category: "PROGRAMMING_TECH",
    keywords: /\b(code|bug|error|typescript|python|javascript|react|node|api|database|sql|docker|server|crash|exception)\b/i,
  },
  {
    category: "FINANCE_BUDGET",
    keywords: /\b(money|budget|save|saving|debt|loan|emi|invest|expense|salary split|tax|finance)\b/i,
  },
  {
    category: "PRODUCTIVITY_TIME",
    keywords: /\b(time|procrastinat|focus|schedule|routine|habit|productive|burnout|backlog)\b/i,
  },
  {
    category: "BUSINESS_PLANNING",
    keywords: /\b(business|startup|shop|customers|marketing|pricing|revenue|idea|freelance)\b/i,
  },
  {
    category: "TRAVEL_PLANNING",
    keywords: /\b(travel|trip|itinerary|flight|train|hotel|vacation|visa|weekend)\b/i,
  },
  {
    category: "PERSONAL_EMOTIONAL",
    keywords: /\b(stress|anxious|overwhelmed|lonely|relationship|family|confident|motivated|sad)\b/i,
  },
  {
    category: "DAILY_DECISIONS",
    keywords: /\b(decide|decision|choose|should i|rent|buy|laptop|phone|relocate)\b/i,
  },
  {
    category: "KNOWLEDGE_RESEARCH",
    keywords: /\b(explain|what is|how does|research|compare|difference between)\b/i,
  },
];

function detectCategory(text: string, current: ProblemCategory): ProblemCategory {
  if (current !== "GENERAL") return current;
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.keywords.test(text)) {
      return entry.category;
    }
  }
  return "GENERAL";
}

function getSlotsForCategory(category: ProblemCategory): QuestionSlot[] {
  switch (category) {
    case "CAREER_JOBS":
      return [
        {
          key: "qualification",
          question: "I can help you figure this out. First, tell me what your current qualification is.",
          extract: (m) =>
            /\b(diploma|b\.?tech|b\.?e|bsc|mca|bca|12th|10th|graduate|degree|studying|engineering|cs|it)\b/i.test(m)
              ? m.trim()
              : null,
        },
        {
          key: "track",
          question: "Great. Are you looking for a government job, a private job, or higher education?",
          extract: (m) =>
            /\b(government|govt|psu|private|corporate|higher|btech|degree|mba|both)\b/i.test(m)
              ? m.trim()
              : null,
        },
        {
          key: "location",
          question: "Which state or city are you interested in working or applying in?",
          extract: (m) => (m.trim().length >= 2 && m.trim().length <= 60 ? m.trim() : null),
        },
        {
          key: "priority",
          question:
            "Understood. What is your main priority: getting a job as soon as possible, earning a higher salary, or preparing for a competitive examination?",
          extract: (m) => (m.trim().length >= 3 ? m.trim() : null),
        },
      ];
    case "PROGRAMMING_TECH":
      return [
        {
          key: "tech_stack",
          question: "Got it. Which language, framework, or tool are you using?",
          extract: (m) => (m.trim().length >= 2 ? m.trim() : null),
        },
        {
          key: "error_or_symptom",
          question: "What exact error message or unexpected behavior are you seeing?",
          extract: (m) => (m.trim().length >= 3 ? m.trim() : null),
        },
        {
          key: "tried_so_far",
          question: "What have you already tried so far, and what is your goal (quick fix vs clean refactor)?",
          extract: (m) => (m.trim().length >= 3 ? m.trim() : null),
        },
      ];
    case "FINANCE_BUDGET":
      return [
        {
          key: "goal_or_issue",
          question: "I can help you build a clear plan. What is your main financial goal right now (saving, paying off debt, or monthly budgeting)?",
          extract: (m) => (m.trim().length >= 3 ? m.trim() : null),
        },
        {
          key: "income_expense_range",
          question: "Roughly what is your monthly income vs fixed monthly expenses (you can share approximate percentages or ranges)?",
          extract: (m) => (m.trim().length >= 2 ? m.trim() : null),
        },
        {
          key: "timeline",
          question: "What timeline are you aiming for (e.g., 3 months, 1 year)?",
          extract: (m) => (m.trim().length >= 2 ? m.trim() : null),
        },
      ];
    default:
      return [
        {
          key: "specific_goal",
          question: "I'd be glad to help with this. What specific outcome are you hoping to achieve?",
          extract: (m) => (m.trim().length >= 4 ? m.trim() : null),
        },
        {
          key: "constraints",
          question: "What are your main constraints right now (such as time, budget, or current experience)?",
          extract: (m) => (m.trim().length >= 3 ? m.trim() : null),
        },
      ];
  }
}

function formatSolutionMessage(payload: SolutionPayload): string {
  const lines: string[] = [
    `*Problem Summary*`,
    payload.problemSummary,
    ``,
    `*Verified Facts*`,
    ...payload.verifiedFacts.map((f) => `- ${f}`),
    ``,
    `*Assumptions*`,
    ...payload.assumptions.map((a) => `- ${a}`),
    ``,
    `*Recommended Solution*`,
    payload.recommendedSolution,
    ``,
    `*Step-by-Step Action Plan*`,
    ...payload.actionPlan.map((s, idx) => `${idx + 1}. ${s}`),
    ``,
    `*Key Resources*`,
    ...payload.resources.map((r) => `- ${r}`),
    ``,
    `*Estimated Effort:* ${payload.estimatedEffort}`,
    ``,
    `*Risks & Limitations*`,
    ...payload.risksAndLimitations.map((r) => `- ${r}`),
    ``,
    `*Alternative Approaches*`,
    ...payload.alternatives.map((a) => `- ${a}`),
    ``,
    payload.followUpQuestion,
  ];
  return lines.join("\n");
}

function buildSolution(
  category: ProblemCategory,
  facts: Record<string, string>,
  summary: string
): SolutionPayload {
  const verifiedFacts = Object.entries(facts).map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`);
  if (verifiedFacts.length === 0) {
    verifiedFacts.push(summary);
  }

  if (category === "CAREER_JOBS") {
    const qual = facts.qualification || "your current qualification";
    const track = facts.track || "your chosen career track";
    const loc = facts.location || "your preferred region";
    const priority = facts.priority || "steady career growth";
    const isGovt = /govt|government|psu/i.test(track);

    return {
      problemSummary: `You have/are pursuing ${qual}, targeting ${track} in ${loc}, with a primary priority of: ${priority}.`,
      rootCauses: [
        "Multiple parallel paths exist after a technical qualification, making it easy to lose focus without a targeted exam or skill roadmap.",
        isGovt
          ? "Government recruitment cycles depend on official state/central notifications and specific eligibility criteria."
          : "Private hiring prioritizes demonstrable projects, core fundamentals, and targeted applications.",
      ],
      recommendedSolution: isGovt
        ? `Focus on state-level technical/clerical recruitment and central PSU/SSC technician tracks aligned with ${qual} in ${loc}, while building a practical backup skill set so you are not idle between exam cycles.`
        : `Target entry-level technical roles matching ${qual} in ${loc} by pairing 2 portfolio projects with structured interview preparation.`,
      actionPlan: isGovt
        ? [
            `Check official ${loc} Public Service Commission / Subordinate Services portals and central SSC/RRB portals for active notifications matching ${qual}.`,
            "Verify exact age limits, domicile rules, and syllabus from the official notification PDF before applying.",
            "Set a daily 3-4 hour study block split between technical core subjects and general aptitude/reasoning.",
            "Build 1 practical project or certification on the side as a fallback for private/contract roles if exam dates are far out.",
          ]
        : [
            `Shortlist 15-20 target employers in ${loc} (or remote) hiring for ${qual}.`,
            "Create a 1-page resume highlighting hands-on coursework, labs, or projects.",
            "Practice core fundamentals and problem-solving for 1 hour daily.",
            "Apply directly on company career pages and follow up via professional networks.",
          ],
      resources: [
        `Official ${loc} State Recruitment / PSC Portal (verify directly on .gov.in)`,
        "SSC / RRB Official Portals for central technical posts",
        "National Career Service (ncs.gov.in) for verified listings",
      ],
      estimatedEffort: "4-12 weeks of consistent daily preparation (exam timelines vary by official schedule).",
      risksAndLimitations: [
        "Exam dates, eligibility rules, and vacancy counts change with each official notification—always verify on the official portal.",
        "Relying on a single exam cycle can cause gaps; keep a parallel skill or backup application plan.",
      ],
      alternatives: [
        "Lateral entry into a higher degree (e.g., B.Tech/B.E. via lateral entrance) if long-term eligibility is a priority.",
        "Apprenticeship programs (NATS/NAPS) to gain paid industry experience while preparing.",
      ],
      verifiedFacts,
      assumptions: [
        "You are eligible to work/apply in the mentioned region and can dedicate regular weekly hours to preparation.",
      ],
      followUpQuestion: "Did this plan match what you're looking for, or would you like me to narrow down specific exam/role tracks?",
    };
  }

  const label = CATEGORY_LABELS[category] || "General";
  const isSensitiveDomain =
    category === "FINANCE_BUDGET" || category === "PERSONAL_EMOTIONAL";

  return {
    problemSummary: summary || `Structured plan for ${label}.`,
    rootCauses: [
      "Unclear prioritization among competing options or constraints.",
      "Need for a step-by-step sequence with measurable checkpoints.",
    ],
    recommendedSolution: `Break your ${label.toLowerCase()} challenge into a focused 2-week execution sprint using the constraints you shared.`,
    actionPlan: [
      "Define one concrete, measurable target for the next 7 days.",
      "Eliminate the biggest bottleneck you identified before adding new tasks.",
      "Set a 15-minute daily checkpoint to track progress and adjust early.",
      "Review results after 7 days and decide whether to scale or pivot.",
    ],
    resources: [
      "Simple checklist or calendar blocking",
      "Official documentation or certified domain advisors where applicable",
    ],
    estimatedEffort: "1-2 weeks for initial measurable progress.",
    risksAndLimitations: isSensitiveDomain
      ? [
          "This is general educational guidance, not licensed financial, legal, or medical advice.",
          "Consult a qualified professional for high-stakes personal decisions.",
        ]
      : [
          "Circumstances may shift; re-evaluate after your first 7-day checkpoint.",
        ],
    alternatives: [
      "Start with a smaller low-risk pilot before committing full time or budget.",
    ],
    verifiedFacts,
    assumptions: ["You want a practical, low-friction plan you can start this week."],
    followUpQuestion: "Did this solution help, or would you like to adjust any part of the plan?",
  };
}

export class MockLLMProvider implements LLMProvider {
  readonly name = "mock";
  private readonly model: string;

  constructor(model = "lifesolve-local-engine-v1") {
    this.model = model;
  }

  async generateTurn(input: OrchestratorInput): Promise<LLMCompletionResult> {
    const start = Date.now();
    const msg = input.userMessage.trim();
    const category = detectCategory(msg, input.currentCategory);
    const facts: Record<string, string> = { ...input.context.collectedFacts };
    const asked = new Set(input.context.questionsAsked);

    // Handle FOLLOW_UP state
    if (input.currentState === "FOLLOW_UP" || input.currentState === "PROVIDING_SOLUTION") {
      const positive = /\b(yes|helped|great|thanks|thank you|good|perfect|solved|awesome)\b/i.test(msg);
      if (positive) {
        const output: OrchestratorLLMOutput = {
          nextState: "COMPLETED",
          category,
          problemSummary: input.problemSummary || "Solved user problem",
          needsSearch: false,
          searchQuery: null,
          questionAskedKey: null,
          extractedFacts: {},
          longTermMemoryCandidate: null,
          replyText:
            "Glad that helped! Feel free to message anytime if you have another problem or want to /reset for a new topic.",
          solutionPayload: null,
        };
        return this.wrap(output, start);
      }
    }

    const slots = getSlotsForCategory(category);
    const extractedFacts: Record<string, string> = {};

    // If we asked a specific question last turn, record the user's answer for that slot
    if (input.context.lastQuestionKey && !facts[input.context.lastQuestionKey]) {
      facts[input.context.lastQuestionKey] = msg;
      extractedFacts[input.context.lastQuestionKey] = msg;
    } else {
      // Opportunistically extract any facts already present in the message
      for (const slot of slots) {
        if (!facts[slot.key]) {
          const val = slot.extract(msg);
          if (val && input.context.turnCount > 0) {
            facts[slot.key] = val;
            extractedFacts[slot.key] = val;
          }
        }
      }
    }

    // Find next unanswered, unasked slot
    const nextSlot = slots.find((s) => !facts[s.key] && !asked.has(s.key));

    const summary =
      input.problemSummary ||
      `${CATEGORY_LABELS[category]}: ${msg.slice(0, 120)}`;

    // If we have enough facts (all slots filled or at least 3 facts collected), provide solution
    const collectedCount = Object.keys(facts).length;
    if (!nextSlot || collectedCount >= slots.length) {
      const solutionPayload = buildSolution(category, facts, summary);
      const output: OrchestratorLLMOutput = {
        nextState: "PROVIDING_SOLUTION",
        category,
        problemSummary: solutionPayload.problemSummary,
        needsSearch: false,
        searchQuery: null,
        questionAskedKey: null,
        extractedFacts,
        longTermMemoryCandidate:
          category === "CAREER_JOBS" && facts.qualification
            ? `Qualification: ${facts.qualification}`
            : null,
        replyText: formatSolutionMessage(solutionPayload),
        solutionPayload,
      };
      return this.wrap(output, start);
    }

    const nextState: ConversationState =
      input.currentState === "GREETING" ? "UNDERSTANDING_PROBLEM" : "ASKING_QUESTIONS";

    const output: OrchestratorLLMOutput = {
      nextState,
      category,
      problemSummary: summary,
      needsSearch: false,
      searchQuery: null,
      questionAskedKey: nextSlot.key,
      extractedFacts,
      longTermMemoryCandidate: null,
      replyText: nextSlot.question,
      solutionPayload: null,
    };

    return this.wrap(output, start);
  }

  private wrap(output: OrchestratorLLMOutput, start: number): LLMCompletionResult {
    return {
      output,
      promptTokens: 180,
      completionTokens: 120,
      estimatedCostUsd: 0,
      latencyMs: Math.max(1, Date.now() - start),
      provider: this.name,
      model: this.model,
    };
  }
}
