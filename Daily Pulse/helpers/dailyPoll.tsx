import { db } from "./db";
import { collectHeadlines } from "./collectHeadlines";
import { flootAiJson } from "./flootAiJson";
import { sqlDate } from "./sqlDate";
import type { PollResult } from "../endpoints/poll_GET.schema";

type StoredPoll = Pick<PollResult, "question" | "options" | "context" | "source" | "link">;

const SCHEMA = {
  type: "object",
  properties: {
    index: { type: "integer" },
    question: { type: "string" },
    options: { type: "array", items: { type: "string" } },
    context: { type: "string" },
  },
  required: ["index", "question", "options", "context"],
  additionalProperties: false,
};

const INSTRUCTIONS = [
  "You write the Daily Pulse Poll: one fun, light question readers vote on, inspired by one of today's numbered headlines.",
  "- Pick a story about technology, AI, gadgets, sports, travel, food or business that invites a personal opinion or habit (would you use it, which do you prefer, how often do you).",
  "- Never about politics, elections, politicians, religion, health or medicine, crime, disasters, war or deaths, and never about a real person's character.",
  "- question: at most 14 words. options: 2 to 4 short choices, at most 5 words each, covering the realistic range of answers.",
  "- context: one neutral sentence (at most 25 words) saying what the story reported, in your own words.",
  '- "index" is the headline number.',
].join("\n");

async function generatePoll(): Promise<StoredPoll> {
  const { catalog, numbered } = await collectHeadlines([
    { id: "ai", label: "AI", take: 6 },
    { id: "tech", label: "Tech", take: 6 },
    { id: "sports", label: "Sports", take: 5 },
    { id: "travel", label: "Travel", take: 5 },
    { id: "food", label: "Food", take: 5 },
    { id: "economy", label: "Business", take: 4 },
  ]);
  if (catalog.length < 3) throw new Error("Not enough headlines for a poll");

  const { data, creditsUsed } = await flootAiJson<{ index?: unknown; question?: unknown; options?: unknown; context?: unknown }>({
    name: "daily_poll",
    instructions: INSTRUCTIONS,
    input: numbered,
    schema: SCHEMA,
  });
  console.log(`Daily poll generated, ${creditsUsed} Floot credits`);

  const index = Number(data.index);
  const question = typeof data.question === "string" ? data.question.trim() : "";
  const options = Array.isArray(data.options)
    ? [...new Set(data.options.filter((o): o is string => typeof o === "string").map((o) => o.trim()).filter(Boolean))].slice(0, 4)
    : [];
  if (!question || options.length < 2 || !Number.isInteger(index) || index < 0 || index >= catalog.length) {
    throw new Error("Poll model returned an unusable poll");
  }
  const story = catalog[index];
  return {
    question,
    options,
    context: typeof data.context === "string" ? data.context.trim() : story.title,
    source: story.source,
    link: story.link,
  };
}

/** Server-side: the poll for a day, written once by AI and then the same for every voter. */
export async function dailyPoll(date: string): Promise<StoredPoll> {
  const read = () =>
    db
      .selectFrom("dailyPolls")
      .select(["question", "options", "context", "source", "link"])
      .where("pollDate", "=", sqlDate(date))
      .executeTakeFirst();
  const existing = await read();
  if (existing) return { ...existing, options: existing.options as unknown as string[] };

  const poll = await generatePoll();
  await db
    .insertInto("dailyPolls")
    .values({ pollDate: date, question: poll.question, options: poll.options, context: poll.context, source: poll.source, link: poll.link })
    .onConflict((oc) => oc.column("pollDate").doNothing())
    .execute();
  const stored = await read();
  if (!stored) throw new Error("Poll was not stored");
  return { ...stored, options: stored.options as unknown as string[] };
}