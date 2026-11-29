import { fetchCategoryNews } from "./fetchCategoryNews";
import { flootAiJson } from "./flootAiJson";
import { newsCategories } from "./newsCategories";
import { storyKey } from "./storyKey";
import type { CategoryId } from "../endpoints/news_GET.schema";
import type { StoryCard } from "../endpoints/cards_GET.schema";

const MAX_CARDS = 8;

const SCHEMA = {
  type: "object",
  properties: {
    cards: {
      type: "array",
      items: {
        type: "object",
        properties: {
          index: { type: "integer" },
          hook: { type: "string" },
          tldr: { type: "array", items: { type: "string" } },
          emoji: { type: "string" },
        },
        required: ["index", "hook", "tldr", "emoji"],
        additionalProperties: false,
      },
    },
  },
  required: ["cards"],
  additionalProperties: false,
};

const INSTRUCTIONS = [
  "You write swipeable story cards for a mobile AI news app.",
  "For EVERY numbered headline write:",
  "- hook: one punchy but accurate line, at most 12 words, that makes the story instantly clear. No clickbait, no exaggeration, no question marks, nothing the headline or snippet does not support.",
  "- tldr: exactly 2 short factual points, at most 16 words each, from the headline and snippet only.",
  "- emoji: one fitting emoji. For deaths, disasters, violence or crime use a plain one like 📰 or 🗞️, never a playful one.",
  "Write in your own words. Be neutral: no opinions or loaded language; treat political parties and figures evenhandedly.",
  '"index" is the headline number.',
].join("\n");

/** Server-side: the top stories of a section as AI-written swipe cards (hook + TL;DR + emoji). */
export async function generateStoryCards(category: CategoryId): Promise<{ cards: StoryCard[]; creditsUsed: number }> {
  const { stories } = await fetchCategoryNews(category);
  // Prefer stories with images so the cards look good, keep newest-first order otherwise.
  const withImage = stories.filter((s) => s.imageUrl);
  const without = stories.filter((s) => !s.imageUrl);
  const picked = [...withImage.slice(0, MAX_CARDS), ...without].slice(0, MAX_CARDS);
  if (picked.length === 0) throw new Error(`No stories for ${category}`);

  const label = newsCategories.find((c) => c.id === category)?.label ?? category;
  const numbered = picked
    .map((s, i) => `[${i}] ${s.source} | ${s.title}${s.snippet ? ` — ${s.snippet.slice(0, 220)}` : ""}`)
    .join("\n");

  const { data, creditsUsed } = await flootAiJson<{
    cards?: { index?: unknown; hook?: unknown; tldr?: unknown; emoji?: unknown }[];
  }>({
    name: "story_cards",
    instructions: INSTRUCTIONS,
    input: `Section: ${label}\n\n${numbered}`,
    schema: SCHEMA,
    maxOutputTokens: 3000,
  });

  const byIndex = new Map<number, { hook: string; tldr: string[]; emoji: string }>();
  for (const c of data.cards ?? []) {
    const index = Number(c.index);
    const hook = typeof c.hook === "string" ? c.hook.trim() : "";
    if (!Number.isInteger(index) || !hook) continue;
    const tldr = Array.isArray(c.tldr)
      ? c.tldr.filter((t): t is string => typeof t === "string" && t.trim().length > 0).map((t) => t.trim()).slice(0, 2)
      : [];
    const emoji = typeof c.emoji === "string" && c.emoji.trim().length <= 8 ? c.emoji.trim() : "📰";
    byIndex.set(index, { hook, tldr, emoji: emoji || "📰" });
  }

  const cards: StoryCard[] = picked.map((s, i) => {
    const ai = byIndex.get(i);
    return {
      key: storyKey(s.link),
      category,
      title: s.title,
      link: s.link,
      source: s.source,
      publishedAt: s.publishedAt,
      snippet: s.snippet,
      imageUrl: s.imageUrl,
      hook: ai?.hook ?? s.title,
      tldr: ai?.tldr ?? (s.snippet ? [s.snippet.slice(0, 140)] : []),
      emoji: ai?.emoji ?? "📰",
    };
  });
  return { cards, creditsUsed };
}