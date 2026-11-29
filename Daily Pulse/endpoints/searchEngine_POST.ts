import superjson from "superjson";
import { schema, InputType, OutputType } from "./searchEngine_POST.schema";
import { db } from "../helpers/db";
import { activeSearchEngine } from "../helpers/activeSearchEngine";

/**
 * Owner tool, preview only: picks the news search engine for the whole app. The setting lives in the
 * database the preview and the published app share, so it takes effect in both within about a minute.
 */
export async function handle(request: Request) {
  if (!new URL(request.url).hostname.endsWith(".sandbox.floot.app")) {
    return new Response(superjson.stringify({ error: "Not found." }), { status: 404 });
  }
  let input: InputType;
  try {
    input = schema.parse(superjson.parse(await request.text()));
  } catch {
    return new Response(superjson.stringify({ error: "Unknown search engine." }), { status: 400 });
  }
  await db
    .insertInto("appSettings")
    .values({ key: "searchEngine", value: input.engine })
    .onConflict((oc) => oc.column("key").doUpdateSet({ value: input.engine, updatedAt: new Date() }))
    .execute();
  const active = await activeSearchEngine(true);
  console.log(`Search engine set to ${active}`);
  return new Response(superjson.stringify({ active } satisfies OutputType), {
    headers: { "Content-Type": "application/json" },
  });
}