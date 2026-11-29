import superjson from "superjson";
import { schema, InputType, OutputType } from "./pollVote_POST.schema";
import { db } from "../helpers/db";
import { dailyPoll } from "../helpers/dailyPoll";
import { pollResult } from "../helpers/pollResult";
import { isRecentNewsDay } from "../helpers/isRecentNewsDay";

export async function handle(request: Request) {
  let input: InputType;
  try {
    input = schema.parse(superjson.parse(await request.text()));
  } catch {
    return new Response(superjson.stringify({ error: "Invalid vote." }), { status: 400 });
  }
  if (!isRecentNewsDay(input.date)) {
    return new Response(superjson.stringify({ error: "Voting on that poll has closed." }), { status: 400 });
  }

  try {
    const poll = await dailyPoll(input.date);
    if (input.optionIndex >= poll.options.length) {
      return new Response(superjson.stringify({ error: "Invalid option." }), { status: 400 });
    }
    // One vote per device per day; the first one counts.
    await db
      .insertInto("pollVotes")
      .values({ pollDate: input.date, deviceId: input.deviceId, optionIndex: input.optionIndex })
      .onConflict((oc) => oc.columns(["pollDate", "deviceId"]).doNothing())
      .execute();
    const result = await pollResult(input.date, input.deviceId);
    return new Response(superjson.stringify(result satisfies OutputType), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Poll vote failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Couldn't save your vote." }), { status: 502 });
  }
}