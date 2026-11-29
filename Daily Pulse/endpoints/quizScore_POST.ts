import superjson from "superjson";
import { sql } from "kysely";
import { schema, InputType, OutputType } from "./quizScore_POST.schema";
import { db } from "../helpers/db";
import { isRecentNewsDay } from "../helpers/isRecentNewsDay";
import { sqlDate } from "../helpers/sqlDate";

// floot:external — the quiz UI was removed, but older iPhone builds still post scores here; keep it for them.
export async function handle(request: Request) {
  let input: InputType;
  try {
    input = schema.parse(superjson.parse(await request.text()));
  } catch {
    return new Response(superjson.stringify({ error: "Invalid score." }), { status: 400 });
  }
  if (!isRecentNewsDay(input.date) || input.score > input.total) {
    return new Response(superjson.stringify({ error: "Invalid score." }), { status: 400 });
  }

  try {
    await db
      .insertInto("quizScores")
      .values({ quizDate: input.date, deviceId: input.deviceId, score: input.score, total: input.total })
      .onConflict((oc) => oc.columns(["quizDate", "deviceId"]).doNothing())
      .execute();

    const mine = await db
      .selectFrom("quizScores")
      .select(["score", "total"])
      .where("quizDate", "=", sqlDate(input.date))
      .where("deviceId", "=", input.deviceId)
      .executeTakeFirstOrThrow();

    const stats = await db
      .selectFrom("quizScores")
      .select([
        sql<string>`count(*)`.as("players"),
        sql<string>`count(*) filter (where score < ${mine.score})`.as("beaten"),
        sql<string>`coalesce(avg(score), 0)`.as("average"),
      ])
      .where("quizDate", "=", sqlDate(input.date))
      .executeTakeFirstOrThrow();

    const players = Number(stats.players);
    const beaten = Number(stats.beaten);
    const output: OutputType = {
      score: mine.score,
      total: mine.total,
      players,
      percentile: players > 1 ? Math.round((beaten / (players - 1)) * 100) : null,
      averageScore: Math.round(Number(stats.average) * 10) / 10,
    };
    return new Response(superjson.stringify(output), { headers: { "Content-Type": "application/json" } });
  } catch (error) {
    console.error("Quiz score failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Couldn't save your score." }), { status: 502 });
  }
}