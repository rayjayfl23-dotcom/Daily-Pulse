import superjson from "superjson";
import { schema, OutputType } from "./backup_POST.schema";
import { db } from "../helpers/db";
import { getServerUserSession } from "../helpers/getServerUserSession";
import type { Json } from "../helpers/schema";

const MAX_BYTES = 400_000;

/** Saves the signed-in reader's backup (streak/XP/badges, saved stories, followed sections and topics). */
export async function handle(request: Request) {
  let userId: number;
  try {
    userId = (await getServerUserSession(request)).user.id;
  } catch {
    return new Response(superjson.stringify({ error: "Sign in to back up." }), { status: 401 });
  }
  const text = await request.text();
  if (text.length > MAX_BYTES) {
    return new Response(superjson.stringify({ error: "That backup is too large." }), { status: 413 });
  }
  let data: Json;
  try {
    data = schema.parse(superjson.parse(text)).data as unknown as Json;
  } catch {
    return new Response(superjson.stringify({ error: "Invalid backup." }), { status: 400 });
  }
  try {
    const now = new Date();
    await db
      .insertInto("userBackups")
      .values({ userId, data, updatedAt: now })
      .onConflict((oc) => oc.column("userId").doUpdateSet({ data, updatedAt: now }))
      .execute();
    return new Response(superjson.stringify({ updatedAt: now.toISOString() } satisfies OutputType), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Backup save failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Couldn't back up right now." }), { status: 502 });
  }
}