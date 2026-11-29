import superjson from "superjson";
import { schema, OutputType } from "./digest_GET.schema";
import { generateDigest } from "../helpers/generateDigest";
import { aiErrorResponse } from "../helpers/aiErrorResponse";

export async function handle(request: Request) {
  let category: OutputType["category"];
  try {
    category = schema.parse({ category: new URL(request.url).searchParams.get("category") }).category;
  } catch {
    return new Response(superjson.stringify({ error: "Unknown section." }), { status: 400 });
  }

  try {
    const { points, creditsUsed } = await generateDigest(category);
    console.log(`Digest ${category}: ${points.length} points, ${creditsUsed} Floot credits`);
    const output: OutputType = { category, points, generatedAt: new Date().toISOString() };
    return new Response(superjson.stringify(output), {
      headers: {
        "Content-Type": "application/json",
        // One digest per section per hour for everyone.
        "Cache-Control": "public, max-age=900, s-maxage=3600, stale-while-revalidate=1800",
      },
    });
  } catch (error) {
    return aiErrorResponse(error, "This section's digest is unavailable right now.");
  }
}