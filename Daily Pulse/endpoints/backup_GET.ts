import superjson from "superjson";
import type { BackupData, OutputType } from "./backup_GET.schema";
import { db } from "../helpers/db";
import { getServerUserSession } from "../helpers/getServerUserSession";

/** The signed-in reader's cloud backup (null before the first one). */
export async function handle(request: Request) {
  let userId: number;
  try {
    userId = (await getServerUserSession(request)).user.id;
  } catch {
    return new Response(superjson.stringify({ error: "Sign in to use your backup." }), { status: 401 });
  }
  try {
    const row = await db
      .selectFrom("userBackups")
      .select(["data", "updatedAt"])
      .where("userId", "=", userId)
      .executeTakeFirst();
    const output: OutputType = {
      data: row ? (row.data as BackupData) : null,
      updatedAt: row ? new Date(row.updatedAt).toISOString() : null,
    };
    return new Response(superjson.stringify(output), {
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Backup read failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Couldn't load your backup right now." }), { status: 502 });
  }
}