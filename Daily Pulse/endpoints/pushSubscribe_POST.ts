import superjson from "superjson";
import { schema, InputType, OutputType } from "./pushSubscribe_POST.schema";
import { db } from "../helpers/db";
import type { Json } from "../helpers/schema";

function identityOf(sub: Record<string, unknown>): string | null {
  for (const field of ["endpoint", "fcmToken", "apnsToken"]) {
    const v = sub[field];
    if (typeof v === "string" && v.length > 0 && v.length <= 4000) return v;
  }
  return null;
}

function validTimezone(tz: string | undefined): string {
  if (!tz) return "America/New_York";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return "America/New_York";
  }
}

/** Saves this device's push subscription (one row per subscription identity) with its alert settings. */
export async function handle(request: Request) {
  let input: InputType;
  try {
    input = schema.parse(superjson.parse(await request.text()));
  } catch {
    return new Response(superjson.stringify({ error: "Invalid subscription." }), { status: 400 });
  }
  const identity = identityOf(input.subscription);
  if (!identity || JSON.stringify(input.subscription).length > 8000) {
    return new Response(superjson.stringify({ error: "Invalid subscription." }), { status: 400 });
  }

  try {
    if (input.previousIdentity && input.previousIdentity !== identity) {
      await db
        .deleteFrom("pushSubscriptions")
        .where("identity", "=", input.previousIdentity)
        .where("deviceId", "=", input.deviceId)
        .execute();
    }
    const values = {
      deviceId: input.deviceId,
      // Stored as a real JSON object (not a string) so it goes straight back into sendPushNotifications.
      subscription: input.subscription as Json,
      timezone: validTimezone(input.timezone),
      ...(input.morning !== undefined ? { morning: input.morning } : {}),
      ...(input.streakAlerts !== undefined ? { streakAlerts: input.streakAlerts } : {}),
      ...(input.streak !== undefined ? { streak: input.streak } : {}),
      ...(input.lastActiveDay !== undefined ? { lastActiveDay: input.lastActiveDay } : {}),
      updatedAt: new Date(),
    };
    await db
      .insertInto("pushSubscriptions")
      .values({ identity, ...values })
      .onConflict((oc) => oc.column("identity").doUpdateSet(values))
      .execute();
    return new Response(superjson.stringify({ ok: true } satisfies OutputType), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Push subscribe failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Couldn't turn on notifications." }), { status: 502 });
  }
}