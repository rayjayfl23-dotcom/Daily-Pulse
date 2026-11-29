import superjson from "superjson";
import { schema, InputType, OutputType } from "./react_POST.schema";
import { db } from "../helpers/db";
import { reactionCounts } from "../helpers/reactionCounts";

export async function handle(request: Request) {
  let input: InputType;
  try {
    input = schema.parse(superjson.parse(await request.text()));
  } catch {
    return new Response(superjson.stringify({ error: "Invalid reaction." }), { status: 400 });
  }

  try {
    if (input.reaction === null) {
      await db
        .deleteFrom("storyReactions")
        .where("storyKey", "=", input.key)
        .where("deviceId", "=", input.deviceId)
        .execute();
    } else {
      await db
        .insertInto("storyReactions")
        .values({ storyKey: input.key, deviceId: input.deviceId, reaction: input.reaction })
        .onConflict((oc) => oc.columns(["storyKey", "deviceId"]).doUpdateSet({ reaction: input.reaction!, createdAt: new Date() }))
        .execute();
    }
    const [counts] = await reactionCounts([input.key]);
    return new Response(superjson.stringify({ counts } satisfies OutputType), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("React failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Couldn't save your reaction." }), { status: 502 });
  }
}