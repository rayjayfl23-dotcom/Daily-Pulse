import { db } from "./db";
import { collectHeadlines } from "./collectHeadlines";
import { flootAiJson } from "./flootAiJson";
import { sqlDate } from "./sqlDate";
import type { QuizQuestion } from "../endpoints/quiz_GET.schema";

const QUESTION_COUNT = 5;

const SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          index: { type: "integer" },
          question: { type: "string" },
          correct: { type: "string" },
          wrong: { type: "array", items: { type: "string" } },
          explanation: { type: "string" },
        },
        required: ["index", "question", "correct", "wrong", "explanation"],
        additionalProperties: false,
      },
    },
  },
  required: ["questions"],
  additionalProperties: false,
};

const INSTRUCTIONS = [
  "You write the Daily Pulse quiz: 7 multiple-choice questions about today's news, from the numbered headlines.",
  "- Each question is about a DIFFERENT story, spread across sections. Prefer stories that are interesting and light: technology, AI, business, sports, travel, food, science.",
  "- Skip stories about deaths, disasters, violence, crime, abuse or illness, and never ask about political parties or politicians' positions.",
  "- The correct answer must be stated in that headline or snippet. Give 3 wrong answers that are plausible but clearly wrong to someone who read the story.",
  "- Questions at most 16 words; answers at most 6 words each; explanation one short sentence saying what happened.",
  '- "index" is the headline number the question is based on. Write in your own words; be neutral.',
].join("\n");

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function generateQuiz(): Promise<QuizQuestion[]> {
  const { catalog, numbered } = await collectHeadlines([
    { id: "top", label: "World", take: 6 },
    { id: "ai", label: "AI", take: 6 },
    { id: "tech", label: "Tech", take: 6 },
    { id: "economy", label: "Business", take: 5 },
    { id: "sports", label: "Sports", take: 6 },
    { id: "travel", label: "Travel", take: 4 },
    { id: "food", label: "Food", take: 4 },
  ]);
  if (catalog.length < 8) throw new Error("Not enough headlines for a quiz");

  const { data, creditsUsed } = await flootAiJson<{
    questions?: { index?: unknown; question?: unknown; correct?: unknown; wrong?: unknown; explanation?: unknown }[];
  }>({ name: "daily_quiz", instructions: INSTRUCTIONS, input: numbered, schema: SCHEMA, effort: "medium", maxOutputTokens: 4000 });
  console.log(`Daily quiz generated, ${creditsUsed} Floot credits`);

  const used = new Set<number>();
  const questions: QuizQuestion[] = [];
  for (const q of data.questions ?? []) {
    const index = Number(q.index);
    const question = typeof q.question === "string" ? q.question.trim() : "";
    const correct = typeof q.correct === "string" ? q.correct.trim() : "";
    const wrong = Array.isArray(q.wrong)
      ? [...new Set(q.wrong.filter((w): w is string => typeof w === "string").map((w) => w.trim()))].filter(
          (w) => w && w.toLowerCase() !== correct.toLowerCase(),
        )
      : [];
    if (!question || !correct || wrong.length < 3) continue;
    if (!Number.isInteger(index) || index < 0 || index >= catalog.length || used.has(index)) continue;
    used.add(index);
    const options = shuffle([correct, ...wrong.slice(0, 3)]);
    questions.push({
      question,
      options,
      answerIndex: options.indexOf(correct),
      explanation: typeof q.explanation === "string" ? q.explanation.trim() : "",
      source: catalog[index].source,
      link: catalog[index].link,
    });
    if (questions.length === QUESTION_COUNT) break;
  }
  if (questions.length < 3) throw new Error("Quiz model returned too few usable questions");
  return questions;
}

/** Server-side: the quiz for a day, written once by AI and then the same for every player. */
export async function dailyQuiz(date: string): Promise<QuizQuestion[]> {
  const existing = await db.selectFrom("dailyQuizzes").select("questions").where("quizDate", "=", sqlDate(date)).executeTakeFirst();
  if (existing) return existing.questions as unknown as QuizQuestion[];

  const questions = await generateQuiz();
  await db
    .insertInto("dailyQuizzes")
    .values({ quizDate: date, questions: questions as unknown as never })
    .onConflict((oc) => oc.column("quizDate").doNothing())
    .execute();
  // Another request may have stored its quiz first: everyone gets that one.
  const stored = await db.selectFrom("dailyQuizzes").select("questions").where("quizDate", "=", sqlDate(date)).executeTakeFirstOrThrow();
  return stored.questions as unknown as QuizQuestion[];
}