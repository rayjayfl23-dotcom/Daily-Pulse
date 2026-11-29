import { fetchCategoryNews } from "./fetchCategoryNews";
import { flootAiJson } from "./flootAiJson";
import type { BriefingItem } from "../endpoints/briefing_GET.schema";
import type { CategoryId, Story } from "../endpoints/news_GET.schema";

const SECTIONS: { id: CategoryId; label: string; take: number }[] = [
  { id: "top", label: "World & US", take: 10 },
  { id: "politics", label: "Politics", take: 6 },
  { id: "economy", label: "Economy", take: 6 },
  { id: "ai", label: "AI", take: 6 },
  { id: "tech", label: "Technology", take: 6 },
  { id: "sports", label: "Sports", take: 6 },
];

const MAX_ITEMS = 6;

const INSTRUCTIONS = `You write the daily briefing at the top of an AI news app.
From the numbered headlines, choose the 9 most significant stories right now, most important first. Spread them across the sections (World & US, Politics, Economy, AI, Technology, Sports) and never write two bullets about the same story.
Write each as ONE plain, neutral, factual sentence of at most 28 words, using only facts stated in that headline or snippet, in your own words. Do not add opinions, predictions, speculation or loaded language, and treat political parties, figures and viewpoints evenhandedly.
Also write "headline": the day in one line, at most 16 words, naming the two or three biggest stories factually and neutrally (no clickbait, no exclamation marks).
"index" is the number of the headline a bullet is based on.`;

const SCHEMA = {
  type: "object",
  properties: {
    headline: { type: "string" },
    bullets: {
      type: "array",
      items: {
        type: "object",
        properties: { text: { type: "string" }, index: { type: "integer" } },
        required: ["text", "index"],
        additionalProperties: false,
      },
    },
  },
  required: ["headline", "bullets"],
  additionalProperties: false,
};

/** Server-side: an AI summary of the day's top headlines (gpt-6-luna: fast, low cost). */
export async function generateBriefing(): Promise<{ items: BriefingItem[]; headline: string; creditsUsed: number }> {
  const sections = await Promise.all(
    SECTIONS.map(async (s) => {
      try {
        return { ...s, stories: (await fetchCategoryNews(s.id)).stories.slice(0, s.take) };
      } catch {
        return { ...s, stories: [] as Story[] };
      }
    }),
  );
  const catalog: { story: Story; section: string }[] = sections.flatMap((s) =>
    s.stories.map((story) => ({ story, section: s.label })),
  );
  if (catalog.length < 5) throw new Error("Not enough headlines to write a briefing");

  const numbered = catalog
    .map(
      (c, i) =>
        `[${i}] ${c.section} | ${c.story.source} | ${c.story.title}${c.story.snippet ? ` — ${c.story.snippet.slice(0, 160)}` : ""}`,
    )
    .join("\n");

  const { data, creditsUsed } = await flootAiJson<{ headline?: unknown; bullets?: { text?: unknown; index?: unknown }[] }>(
    { name: "briefing", instructions: INSTRUCTIONS, input: numbered, schema: SCHEMA },
  );

  // At most 2 bullets per section, so the briefing spans the whole paper.
  const used = new Set<number>();
  const perSection = new Map<string, number>();
  const items: BriefingItem[] = [];
  for (const b of data.bullets ?? []) {
    const index = Number(b.index);
    const sentence = typeof b.text === "string" ? b.text.trim() : "";
    if (!sentence || !Number.isInteger(index) || index < 0 || index >= catalog.length || used.has(index)) continue;
    const { story, section } = catalog[index];
    if ((perSection.get(section) ?? 0) >= 2) continue;
    used.add(index);
    perSection.set(section, (perSection.get(section) ?? 0) + 1);
    items.push({ text: sentence, section, source: story.source, link: story.link });
    if (items.length === MAX_ITEMS) break;
  }
  if (items.length === 0) throw new Error("Briefing model returned no usable bullets");

  const headline = typeof data.headline === "string" ? data.headline.trim().slice(0, 160) : "";
  return { items, headline, creditsUsed };
}