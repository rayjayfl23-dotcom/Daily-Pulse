import superjson from "superjson";
import { sendPushNotifications } from "@floot/push";
import { schema, InputType, OutputType } from "./pushTest_POST.schema";
import { db } from "../helpers/db";

/** Sends one test notification to this device's own subscriptions. */
export async function handle(request: Request) {
  let input: InputType;
  try {
    input = schema.parse(superjson.parse(await request.text()));
  } catch {
    return new Response(superjson.stringify({ error: "Invalid request." }), { status: 400 });
  }
  try {
    const rows = await db
      .selectFrom("pushSubscriptions")
      .select(["identity", "subscription"])
      .where("deviceId", "=", input.deviceId)
      .execute();
    if (rows.length === 0) {
      return new Response(superjson.stringify({ error: "Notifications aren't on for this device yet." }), { status: 404 });
    }
    const results = await sendPushNotifications(
      rows.map((r) => r.subscription as never),
      {
        title: "🔔 Daily Pulse notifications are on",
        body: "You'll get your morning brief at 8 AM, and a heads-up at 8 PM if your streak is about to end.",
        url: "/",
        tag: `test-${Date.now()}`,
      },
    );
    const gone = rows.filter((_, i) => results[i]?.gone).map((r) => r.identity);
    if (gone.length) await db.deleteFrom("pushSubscriptions").where("identity", "in", gone).execute();
    const sent = results.filter((r) => r.success).length;
    if (sent === 0) console.error("Push test failed", JSON.stringify(results).slice(0, 500));
    return new Response(superjson.stringify({ sent } satisfies OutputType), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Push test failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Couldn't send a test notification." }), { status: 502 });
  }
}