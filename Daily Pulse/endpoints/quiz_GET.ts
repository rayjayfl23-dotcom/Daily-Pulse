import superjson from "superjson";
import { schema, OutputType } from "./quiz_GET.schema";
import { dailyQuiz } from "../helpers/dailyQuiz";
import { isRecentNewsDay } from "../helpers/isRecentNewsDay";
import { aiErrorResponse } from "../helpers/aiErrorResponse";

export async function handle(request: Request) {
  let date: string;
  try {
    date = schema.parse({ date: new URL(request.url).searchParams.get("date") }).date;
  } catch {
    return new Response(superjson.stringify({ error: "Invalid date." }), { status: 400 });
  }
  if (!isRecentNewsDay(date)) {
    return new Response(superjson.stringify({ error: "That quiz isn't available." }), { status: 404 });
  }

  try {
    const questions = await dailyQuiz(date);
    return new Response(superjson.stringify({ date, questions } satisfies OutputType), {
      headers: {
        "Content-Type": "application/json",
        // A day's quiz never changes once written.
        "Cache-Control": "public, max-age=600, s-maxage=3600",
      },
    });
  } catch (error) {
    return aiErrorResponse(error, "Today's quiz isn't ready yet. Try again in a minute.");
  }
}