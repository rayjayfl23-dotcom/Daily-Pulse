import superjson from "superjson";
import { schema, InputType, OutputType } from "./pushUnsubscribe_POST.schema";
import { db } from "../helpers/db";

/** Forgets every push subscription of this device. */
export async function handle(request: Request) {
  let input: InputType;
  try {
    input = schema.parse(superjson.parse(await request.text()));
  } catch {
    return new Response(superjson.stringify({ error: "Invalid request." }), { status: 400 });
  }
  try {
    await db.deleteFrom("pushSubscriptions").where("deviceId", "=", input.deviceId).execute();
    return new Response(superjson.stringify({ ok: true } satisfies OutputType), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Push unsubscribe failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Couldn't turn off notifications." }), { status: 502 });
  }
}