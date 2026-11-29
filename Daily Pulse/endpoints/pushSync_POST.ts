import superjson from "superjson";
import { schema, InputType, OutputType } from "./pushSync_POST.schema";
import { db } from "../helpers/db";

function validTimezone(tz: string): string | undefined {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return undefined;
  }
}

/** Updates this device's alert settings and streak (so the streak saver knows whether it read today). */
export async function handle(request: Request) {
  let input: InputType;
  try {
    input = schema.parse(superjson.parse(await request.text()));
  } catch {
    return new Response(superjson.stringify({ error: "Invalid settings." }), { status: 400 });
  }
  const timezone = input.timezone ? validTimezone(input.timezone) : undefined;
  try {
    const result = await db
      .updateTable("pushSubscriptions")
      .set({
        ...(timezone ? { timezone } : {}),
        ...(input.morning !== undefined ? { morning: input.morning } : {}),
        ...(input.streakAlerts !== undefined ? { streakAlerts: input.streakAlerts } : {}),
        ...(input.breakingAlerts !== undefined ? { breakingAlerts: input.breakingAlerts } : {}),
        ...(input.streak !== undefined ? { streak: input.streak } : {}),
        ...(input.lastActiveDay !== undefined ? { lastActiveDay: input.lastActiveDay } : {}),
        updatedAt: new Date(),
      })
      .where("deviceId", "=", input.deviceId)
      .executeTakeFirst();
    return new Response(superjson.stringify({ updated: Number(result.numUpdatedRows) } satisfies OutputType), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Push sync failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Couldn't save your notification settings." }), { status: 502 });
  }
}