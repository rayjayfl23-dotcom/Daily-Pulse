import { flootAi, FlootAiOutOfCreditsError } from "@floot/ai";
import { upload } from "@floot/storage";
import { db } from "./db";
import { storyArtConfig } from "./storyArtConfig";
import type { CategoryId } from "../endpoints/news_GET.schema";

type ArtJob = { key: string; category: CategoryId; hook: string; title: string };

const PALETTE: Record<CategoryId, string> = {
  top: "violet, electric blue and mint",
  ai: "lavender, violet and mint",
  tech: "electric blue, indigo and cyan",
  sports: "mint green, emerald and sky blue",
  economy: "mint, teal and violet",
  markets: "blue, mint and warm gold",
  politics: "violet, rose and blue",
  travel: "cyan, warm amber and violet",
  food: "warm amber, coral and mint",
};

function promptFor(job: ArtJob): string {
  return [
    "An original editorial illustration for a mobile news story card, portrait format.",
    `The story: "${job.hook}" (headline: "${job.title}").`,
    `Style: bold, modern, slightly abstract digital illustration with soft glowing gradients in ${PALETTE[job.category]} on a deep night-blue background, cinematic light, depth, one clear focal idea, calm empty space in the lower third.`,
    "Show the topic through symbolic objects, places or anonymous silhouettes.",
    "Never depict any real, identifiable person, and never imitate a photo of a real event.",
    "No text, letters, numbers, logos, brand marks, team crests or watermarks anywhere in the image.",
    "No gore or violence; for tragic stories use quiet, respectful symbolism.",
  ].join(" ");
}

async function madeToday(): Promise<number> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const row = await db
    .selectFrom("storyArt")
    .select((eb) => eb.fn.countAll<string>().as("n"))
    .where("createdAt", ">=", start)
    .executeTakeFirst();
  return Number(row?.n ?? 0);
}

/**
 * Background task (queued by /_api/cards when story art is on): makes art for cards that have none,
 * one at a time, within the daily cap. Pass force to make art while the feature is off (owner testing).
 */
export async function makeStoryArt(payload: { cards: ArtJob[]; force?: boolean }): Promise<{ made: string[] }> {
  const made: string[] = [];
  if (!storyArtConfig.enabled && !payload.force) return { made };
  const cards = (payload.cards ?? []).slice(0, 8);
  if (cards.length === 0) return { made };

  const existing = await db
    .selectFrom("storyArt")
    .select("storyKey")
    .where("storyKey", "in", cards.map((c) => c.key))
    .execute();
  const have = new Set(existing.map((e) => e.storyKey));
  let budget = storyArtConfig.dailyCap - (await madeToday());

  for (const job of cards) {
    if (have.has(job.key)) continue;
    if (budget <= 0) {
      console.log("Story art: daily cap reached");
      break;
    }
    try {
      const result = await flootAi.generateImage({
        model: storyArtConfig.model,
        prompt: promptFor(job),
        size: "1024x1536",
        quality: storyArtConfig.quality,
        output_format: "jpeg",
        n: 1,
      });
      const b64 = result.data?.[0]?.b64_json;
      if (!b64) throw new Error("No image returned");
      const bytes = Buffer.from(b64, "base64");
      const target = await upload({
        visibility: "public",
        filename: `story-art/${job.key}.jpg`,
        contentType: "image/jpeg",
        sizeBytes: bytes.length,
      });
      if (!target.ok) throw new Error(`Storage refused: ${target.error.message}`);
      const put = await fetch(target.presignedUrl, { method: "PUT", headers: target.headers, body: bytes });
      if (!put.ok) throw new Error(`Upload answered ${put.status}`);
      await db
        .insertInto("storyArt")
        .values({ storyKey: job.key, imageUrl: target.url, category: job.category })
        .onConflict((oc) => oc.column("storyKey").doNothing())
        .execute();
      made.push(job.key);
      budget -= 1;
      console.log(`Story art made for ${job.key}: ${result.flootCredits?.consumed ?? "?"} Floot credits`);
    } catch (error) {
      if (error instanceof FlootAiOutOfCreditsError) {
        console.error("Story art stopped: OUT_OF_CREDITS");
        break;
      }
      // One refused or failed picture never stops the rest; the card keeps its photo.
      console.error(`Story art failed for ${job.key}:`, error instanceof Error ? error.message : error);
    }
  }
  return { made };
}