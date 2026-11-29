import { fetchCategoryNews } from "./fetchCategoryNews";
import { flootAiJson } from "./flootAiJson";
import { newsCategories } from "./newsCategories";
import type { CategoryId } from "../endpoints/news_GET.schema";
import type { DigestPoint } from "../endpoints/digest_GET.schema";

const SCHEMA = {
  type: "object",
  properties: {
    points: {
      type: "array",
      items: {
        type: "object",
        properties: { text: { type: "string" }, index: { type: "integer" } },
        required: ["text", "index"],
        additionalProperties: false,
      },
    },
  },
  required: ["points"],
  additionalProperties: false,
};

/** Server-side: "3 things to know" for one section, written by gpt-6-luna from the section's headlines. */
export async function generateDigest(category: CategoryId): Promise<{ points: DigestPoint[]; creditsUsed: number }> {
  const label = newsCategories.find((c) => c.id === category)?.label ?? category;
  const stories = (await fetchCategoryNews(category)).stories.slice(0, 18);
  if (stories.length < 3) throw new Error("Not enough headlines for a digest");

  const numbered = stories
    .map((s, i) => `[${i}] ${s.source} | ${s.title}${s.snippet ? ` — ${s.snippet.slice(0, 180)}` : ""}`)
    .join("\n");

  const { data, creditsUsed } = await flootAiJson<{ points?: { text?: unknown; index?: unknown }[] }>({
    name: "section_digest",
    instructions: `You write "3 things to know" for the ${label} section of an AI news app.
From the numbered headlines, pick the 3 most significant DIFFERENT stories and write each as one plain, neutral, factual sentence of at most 24 words, in your own words, using only facts in that headline or snippet. No opinions, predictions or loaded language; treat political parties and figures evenhandedly. "index" is the headline's number.`,
    input: numbered,
    schema: SCHEMA,
  });

  const used = new Set<number>();
  const points: DigestPoint[] = [];
  for (const p of data.points ?? []) {
    const index = Number(p.index);
    const text = typeof p.text === "string" ? p.text.trim() : "";
    if (!text || !Number.isInteger(index) || index < 0 || index >= stories.length || used.has(index)) continue;
    used.add(index);
    points.push({ text, source: stories[index].source, link: stories[index].link });
    if (points.length === 3) break;
  }
  if (points.length === 0) throw new Error("Digest model returned no usable points");
  return { points, creditsUsed };
}