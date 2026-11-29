import superjson from "superjson";
import { schema, InputType, OutputType } from "./poll_GET.schema";
import { pollResult } from "../helpers/pollResult";
import { isRecentNewsDay } from "../helpers/isRecentNewsDay";
import { aiErrorResponse } from "../helpers/aiErrorResponse";

export async function handle(request: Request) {
  let input: InputType;
  try {
    const url = new URL(request.url);
    input = schema.parse({ date: url.searchParams.get("date"), deviceId: url.searchParams.get("deviceId") });
  } catch {
    return new Response(superjson.stringify({ error: "Invalid request." }), { status: 400 });
  }
  if (!isRecentNewsDay(input.date)) {
    return new Response(superjson.stringify({ error: "That poll isn't available." }), { status: 404 });
  }

  try {
    const result = await pollResult(input.date, input.deviceId);
    return new Response(superjson.stringify(result satisfies OutputType), {
      headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return aiErrorResponse(error, "Today's poll isn't ready yet. Try again in a minute.");
  }
}