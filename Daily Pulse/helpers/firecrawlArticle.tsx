import { isPaywalledUrl } from "./paywallDomains";

/** Markdown → plain paragraphs: drops images, link targets, headings marks and boilerplate lines. */
function plainText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/[*_`>]+/g, "")
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length >= 60 && !/cookie|subscribe|newsletter|all rights reserved|sign up/i.test(p.slice(0, 200)))
    .join("\n\n");
}

/**
 * Server-side: a public article's readable text through Firecrawl, for when the direct read fails
 * (script-rendered pages, bot walls). Never used for paywalled publishers. Returns null when unreadable.
 */
export async function firecrawlArticle(
  url: string,
  options: { timeoutMs?: number; maxChars?: number } = {},
): Promise<string | null> {
  // Read loosely: the key exists only once the owner connects Firecrawl.
  const apiKey = (process.env as Record<string, string | undefined>).FIRECRAWL_API_KEY;
  if (!apiKey || isPaywalledUrl(url)) return null;
  const timeoutMs = options.timeoutMs ?? 12000;
  try {
    const response = await fetch("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        formats: ["markdown"],
        onlyMainContent: true,
        // A cached copy up to a day old is fine for a news brief, and costs the same.
        maxAge: 86_400_000,
        timeout: timeoutMs,
        proxy: "basic",
        blockAds: true,
      }),
      signal: AbortSignal.timeout(timeoutMs + 2000),
    });
    if (!response.ok) {
      console.error(`Firecrawl answered ${response.status} for ${url}`);
      return null;
    }
    const data = (await response.json()) as { success?: boolean; data?: { markdown?: string } };
    const text = plainText(data.data?.markdown ?? "").slice(0, options.maxChars ?? 9000);
    return text.length >= 400 ? text : null;
  } catch (error) {
    console.error("Firecrawl failed:", error instanceof Error ? error.message : error);
    return null;
  }
}