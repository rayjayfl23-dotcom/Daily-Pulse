import superjson from "superjson";
import { schema, OutputType } from "./sharedStory_GET.schema";
import { lookupSharedStory } from "../helpers/lookupSharedStory";

/** The story behind a shared Daily Pulse link. Also called when someone shares, so the story is saved right away. */
export async function handle(request: Request) {
  const url = new URL(request.url);
  const parsed = schema.safeParse({ k: url.searchParams.get("k"), s: url.searchParams.get("s") });
  if (!parsed.success) {
    return new Response(superjson.stringify({ error: "Unknown story link." }), { status: 400 });
  }
  try {
    const story = await lookupSharedStory(parsed.data.k, parsed.data.s);
    return new Response(superjson.stringify({ story } satisfies OutputType), {
      headers: {
        "Content-Type": "application/json",
        // A found story never changes; a miss is retried soon (the feed may not have it yet).
        "Cache-Control": story ? "public, max-age=3600, s-maxage=86400" : "public, max-age=60, s-maxage=60",
      },
    });
  } catch (error) {
    console.error("Shared story lookup failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Couldn't load this story right now." }), { status: 502 });
  }
}