import { db } from "./db";
import type { ReactionCounts } from "../endpoints/reactions_GET.schema";

/** Server-side: community reaction counts for a list of stories (stories with none come back as zeros). */
export async function reactionCounts(keys: string[]): Promise<ReactionCounts[]> {
  const rows = keys.length
    ? await db
        .selectFrom("storyReactions")
        .select(["storyKey", "reaction", (eb) => eb.fn.countAll<string>().as("n")])
        .where("storyKey", "in", keys)
        .groupBy(["storyKey", "reaction"])
        .execute()
    : [];

  const map = new Map<string, ReactionCounts>();
  for (const key of keys) map.set(key, { key, fire: 0, wow: 0, insightful: 0, sad: 0, angry: 0, total: 0 });
  for (const r of rows) {
    const entry = map.get(r.storyKey);
    if (!entry) continue;
    const n = Number(r.n);
    entry[r.reaction] = n;
    entry.total += n;
  }
  return [...map.values()];
}