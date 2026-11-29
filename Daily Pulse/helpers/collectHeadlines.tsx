import { fetchCategoryNews } from "./fetchCategoryNews";
import type { CategoryId, Story } from "../endpoints/news_GET.schema";

/** Server-side: the top headlines of several sections, numbered for an AI prompt. Failed sections are skipped. */
export async function collectHeadlines(
  sections: { id: CategoryId; label: string; take: number }[],
): Promise<{ catalog: (Story & { section: string })[]; numbered: string }> {
  const results = await Promise.all(
    sections.map(async (s) => {
      try {
        return (await fetchCategoryNews(s.id)).stories.slice(0, s.take).map((story) => ({ ...story, section: s.label }));
      } catch {
        return [];
      }
    }),
  );
  const catalog = results.flat();
  const numbered = catalog
    .map((c, i) => `[${i}] ${c.section} | ${c.source} | ${c.title}${c.snippet ? ` — ${c.snippet.slice(0, 200)}` : ""}`)
    .join("\n");
  return { catalog, numbered };
}