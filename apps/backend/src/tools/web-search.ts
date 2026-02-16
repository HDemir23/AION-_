/**
 * Web Search Tool — provides search capability to LLMs during debate
 * Simple fetch-based implementation using DuckDuckGo HTML results
 */

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export class WebSearchTool {
  private static readonly USER_AGENT =
    "Mozilla/5.0 (compatible; MonadLLM/1.0)";
  private static readonly SEARCH_URL =
    "https://html.duckduckgo.com/html/";

  /**
   * Search query and return top 5 results
   */
  async search(query: string, limit: number = 5): Promise<SearchResult[]> {
    const params = new URLSearchParams({
      q: query,
      kl: "us-en",
    });

    const url = `${WebSearchTool.SEARCH_URL}?${params}`;

    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": WebSearchTool.USER_AGENT,
        },
        signal: AbortSignal.timeout(10000), // 10s timeout
      });

      if (!response.ok) {
        throw new Error(`Search failed: ${response.status}`);
      }

      const html = await response.text();
      return this.parseResults(html, limit);
    } catch (error) {
      console.error(`Web search failed for "${query}":`, error);
      return [];
    }
  }

  /**
   * Parse DuckDuckGo HTML results
   */
  private parseResults(html: string, limit: number): SearchResult[] {
    const results: SearchResult[] = [];

    // Simple regex-based parsing for speed
    const resultRegex =
      /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>.*?<a[^>]*class="result__url"[^>]*href="[^"]*"[^>]*>(.*?)<\/a>.*?<div[^>]*class="result__snippet"[^>]*>(.*?)<\/div>/gs;

    let match;
    let count = 0;

    while ((match = resultRegex.exec(html)) !== null && count < limit) {
      const [, url, title, urlText, snippet] = match;

      // Clean up HTML entities
      const cleanTitle = this.stripHtml(title || urlText);
      const cleanSnippet = this.stripHtml(snippet);

      if (cleanTitle && cleanSnippet) {
        results.push({
          title: cleanTitle.trim(),
          url: url.trim(),
          snippet: cleanSnippet.trim(),
        });
        count++;
      }
    }

    return results;
  }

  /**
   * Strip HTML tags and entities
   */
  private stripHtml(text: string): string {
    return text
      .replace(/<[^>]+>/g, "") // Remove tags
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#?\w+;/g, "") // Remove other entities
      .trim();
  }
}

export const webSearchTool = new WebSearchTool();
