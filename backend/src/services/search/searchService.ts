import { env } from "../../config/env";
import { logger } from "../../utils/logger";

export interface SearchResult {
  available: boolean;
  summary: string;
  sources: string[];
}

export class SearchService {
  async search(query: string): Promise<SearchResult> {
    if (env.searchProvider === "none" || !env.searchApiKey) {
      return {
        available: false,
        summary:
          "Live web search is not configured. Do not fabricate live dates, vacancies, or prices; instruct the user to verify on official portals.",
        sources: [],
      };
    }

    try {
      if (env.searchProvider === "tavily") {
        const res = await fetch("https://api.tavily.com/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            api_key: env.searchApiKey,
            query,
            max_results: 3,
            include_answer: true,
          }),
        });
        if (!res.ok) {
          throw new Error(`Tavily error ${res.status}`);
        }
        const data = (await res.json()) as {
          answer?: string;
          results?: Array<{ title: string; url: string; content: string }>;
        };
        const sources = (data.results || []).map((r) => `${r.title}: ${r.url}`);
        const summary =
          data.answer ||
          (data.results || []).map((r) => `${r.title} - ${r.content}`).join("\n");
        return { available: true, summary, sources };
      }

      return {
        available: false,
        summary: `Unsupported search provider: ${env.searchProvider}`,
        sources: [],
      };
    } catch (err) {
      logger.warn("Search service failed", {
        error: err instanceof Error ? err.message : String(err),
      });
      return {
        available: false,
        summary: "External search temporarily unavailable.",
        sources: [],
      };
    }
  }
}

export const searchService = new SearchService();
