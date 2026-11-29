import { sendPushNotifications } from "@floot/push";
import { db } from "./db";
import { fetchCategoryNews } from "./fetchCategoryNews";
import { newsDay } from "./newsDay";

const MORNING_HOUR = 8;
const STREAK_HOUR = 20;
const BATCH = 400;

type Row = {
  identity: string;
  subscription: unknown;
  timezone: string;
  streak: number;
};

function localNow(timezone: string, now: Date): { day: string; hour: number } {
  const read = (tz: string) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    return { day: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
  };
  try {
    return read(timezone);
  } catch {
    return read("America/New_York");
  }
}

async function send(
  rows: Row[],
  payload: { title: string; body: string; url: string; tag: string },
  sentColumn: "lastMorningSent" | "lastStreakSent",
  dayOf: (r: Row) => string,
) {
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    const results = await sendPushNotifications(
      batch.map((r) => r.subscription as never),
      payload,
    );
    const gone: string[] = [];
    for (let j = 0; j < batch.length; j++) {
      const res = results[j];
      if (res?.gone) gone.push(batch[j].identity);
      else
        await db
          .updateTable("pushSubscriptions")
          .set({ [sentColumn]: dayOf(batch[j]) })
          .where("identity", "=", batch[j].identity)
          .execute();
    }
    if (gone.length) await db.deleteFrom("pushSubscriptions").where("identity", "in", gone).execute();
    console.log(`${payload.tag}: ${results.filter((r) => r.success).length}/${batch.length} delivered, ${gone.length} gone`);
  }
}

/**
 * Hourly scheduled job: at 8 AM in each reader's own time zone, the morning brief; at 8 PM, a streak saver
 * for readers whose streak (counted on the app's US Eastern news day) ends tonight. Each goes out once a day.
 */
export async function pushDispatch() {
  const now = new Date();
  const today = newsDay(now);
  const yesterday = newsDay(new Date(now.getTime() - 864e5));
  const rows = await db.selectFrom("pushSubscriptions").selectAll().execute();

  const morning: (Row & { day: string })[] = [];
  const streak: (Row & { day: string })[] = [];
  for (const r of rows) {
    const local = localNow(r.timezone, now);
    const row = { identity: r.identity, subscription: r.subscription, timezone: r.timezone, streak: r.streak, day: local.day };
    if (r.morning && local.hour === MORNING_HOUR && r.lastMorningSent !== local.day) morning.push(row);
    if (
      r.streakAlerts &&
      local.hour === STREAK_HOUR &&
      r.streak >= 2 &&
      r.lastActiveDay === yesterday &&
      r.lastActiveDay !== today &&
      r.lastStreakSent !== local.day
    )
      streak.push(row);
  }

  if (morning.length) {
    let headline = "Today's top stories, already read and summarized for you.";
    try {
      const { stories } = await fetchCategoryNews("top");
      if (stories[0]) headline = stories[0].title.length > 140 ? `${stories[0].title.slice(0, 137)}…` : stories[0].title;
    } catch (error) {
      console.error("Morning headline failed", error instanceof Error ? error.message : error);
    }
    await send(
      morning,
      { title: "☀️ Your Daily Pulse is ready", body: headline, url: "/", tag: `morning-${today}` },
      "lastMorningSent",
      (r) => (r as Row & { day: string }).day,
    );
  }

  // One payload per streak length, since the number is in the title.
  const byStreak = new Map<number, (Row & { day: string })[]>();
  for (const r of streak) byStreak.set(r.streak, [...(byStreak.get(r.streak) ?? []), r]);
  for (const [days, group] of byStreak) {
    await send(
      group,
      {
        title: `🔥 Your ${days}-day streak ends tonight`,
        body: "Swipe one story to keep it alive.",
        url: "/swipe",
        tag: `streak-${today}`,
      },
      "lastStreakSent",
      (r) => (r as Row & { day: string }).day,
    );
  }
}