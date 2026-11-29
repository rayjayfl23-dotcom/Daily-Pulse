import { db } from "./db";
import { dailyPoll } from "./dailyPoll";
import { sqlDate } from "./sqlDate";
import type { PollResult } from "../endpoints/poll_GET.schema";

/** Server-side: a day's poll with live vote counts and this device's vote. */
export async function pollResult(date: string, deviceId: string): Promise<PollResult> {
  const poll = await dailyPoll(date);
  const [rows, mine] = await Promise.all([
    db
      .selectFrom("pollVotes")
      .select(["optionIndex", (eb) => eb.fn.countAll<string>().as("n")])
      .where("pollDate", "=", sqlDate(date))
      .groupBy("optionIndex")
      .execute(),
    db
      .selectFrom("pollVotes")
      .select("optionIndex")
      .where("pollDate", "=", sqlDate(date))
      .where("deviceId", "=", deviceId)
      .executeTakeFirst(),
  ]);
  const counts = poll.options.map(() => 0);
  for (const r of rows) if (r.optionIndex >= 0 && r.optionIndex < counts.length) counts[r.optionIndex] = Number(r.n);
  return {
    date,
    ...poll,
    counts,
    total: counts.reduce((a, b) => a + b, 0),
    myVote: mine ? mine.optionIndex : null,
  };
}