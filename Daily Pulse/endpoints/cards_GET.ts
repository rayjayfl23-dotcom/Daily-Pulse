import superjson from "superjson";
import { queueTask } from "@floot/queueTask";
import { schema, OutputType } from "./cards_GET.schema";
import { generateStoryCards } from "../helpers/generateStoryCards";
import { aiErrorResponse } from "../helpers/aiErrorResponse";
import { storyArtConfig } from "../helpers/storyArtConfig";
import { db } from "../helpers/db";
import type { StoryCard } from "./cards_GET.schema";

/** When story art is on: attaches art that is ready and queues art for the rest. Never fails the cards. */
async function withArt(cards: StoryCard[]): Promise<StoryCard[]> {
  if (!storyArtConfig.enabled || cards.length === 0) return cards;
  try {
    const rows = await db
      .selectFrom("storyArt")
      .select(["storyKey", "imageUrl"])
      .where("storyKey", "in", cards.map((c) => c.key))
      .execute();
    const art = new Map(rows.map((r) => [r.storyKey, r.imageUrl]));
    const missing = cards.filter((c) => !art.has(c.key));
    if (missing.length) {
      await queueTask("makeStoryArt", {
        cards: missing.map((c) => ({ key: c.key, category: c.category, hook: c.hook, title: c.title })),
      });
    }
    return cards.map((c) => ({ ...c, artUrl: art.get(c.key) ?? null }));
  } catch (error) {
    console.error("Story art lookup failed", error instanceof Error ? error.message : error);
    return cards;
  }
}

export async function handle(request: Request) {
  let category: OutputType["category"];
  try {
    category = schema.parse({ category: new URL(request.url).searchParams.get("category") }).category;
  } catch {
    return new Response(superjson.stringify({ error: "Unknown section." }), { status: 400 });
  }

  try {
    const generated = await generateStoryCards(category);
    const { creditsUsed } = generated;
    const cards = await withArt(generated.cards);
    console.log(`Cards ${category}: ${cards.length} cards, ${creditsUsed} Floot credits`);
    const output: OutputType = { category, cards, generatedAt: new Date().toISOString() };
    return new Response(superjson.stringify(output), {
      headers: {
        "Content-Type": "application/json",
        // Same cards for everyone: written once an hour per section.
        "Cache-Control": "public, max-age=900, s-maxage=3600, stale-while-revalidate=1800",
      },
    });
  } catch (error) {
    return aiErrorResponse(error, "Stories are unavailable right now.");
  }
}