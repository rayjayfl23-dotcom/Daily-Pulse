import superjson from "superjson";
import { schema, OutputType } from "./ask_POST.schema";
import { answerQuestion } from "../helpers/answerQuestion";
import { aiErrorResponse } from "../helpers/aiErrorResponse";

export async function handle(request: Request) {
  let question: string;
  try {
    question = schema.parse(superjson.parse(await request.text())).question;
  } catch (error) {
    const message =
      error && typeof error === "object" && "issues" in error && Array.isArray(error.issues) && error.issues[0]?.message
        ? String(error.issues[0].message)
        : "Ask a question about the news.";
    return new Response(superjson.stringify({ error: message }), { status: 400 });
  }

  try {
    const { creditsUsed, ...result } = await answerQuestion(question);
    console.log(`Ask answered with ${result.sources.length} sources, ${creditsUsed} Floot credits`);
    return new Response(superjson.stringify(result satisfies OutputType), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    return aiErrorResponse(error, "Pulse couldn't answer that right now. Try again in a moment.");
  }
}