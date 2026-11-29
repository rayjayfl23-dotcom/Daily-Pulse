import { sendPushNotifications } from "@floot/push";
import { db } from "./db";
import { fetchCategoryNews } from "./fetchCategoryNews";
import { flootAiJson } from "./flootAiJson";
import { storyKey } from "./storyKey";
import { lookupSharedStory } from "./lookupSharedStory";
import type { CategoryId, Story } from "../endpoints/news_GET.schema";

const SECTIONS: { id: CategoryId; label: string }[] = [
  { id: "top", label: "Top" },
  { id: "politics", label: "Politics" },
  { id: "economy", label: "Economy" },
];
const FRESH_MS = 3 * 60 * 60 * 1000;
const MAX_CANDIDATES = 40;
const SEEN_KEY = "breakingSeen";
const SEEN_MAX = 800;
const PER_DEVICE_DAILY = 2;
const APP_DAILY = 3;
const MIN_GAP_MS = 90 * 60 * 1000;
const QUIET_FROM = 22;
const QUIET_UNTIL = 7;
const BATCH = 400;

const INSTRUCTIONS = `You are the breaking-news desk of Daily Pulse, a US news app. From the new headlines, pick at most ONE story that deserves a push notification to every reader right now.

The bar is very high: most of the time the answer is none (pick -1). Alert only for major, fast-moving news a broad US audience would want to be interrupted for, such as: a disaster, attack or crash that kills dozens of people or more, or any deadly attack on US soil; a war starting or a major escalation involving the US or a major power; the death, resignation or removal of a head of state or another globally known figure; a landmark Supreme Court ruling or a major US law signed; an emergency Federal Reserve move, a market crash or a historic market milestone; a major election result; a historic hurricane or earthquake.

Never alert for: opinion, analysis, previews, explainers, features, live blogs without a new development, routine politics or campaign news, company earnings or product launches, celebrity or entertainment news, regular sports results, weather forecasts, crimes of local interest, or anything that follows up an event already alerted in the last 24 hours. If several headlines are about one event, pick the clearest. Skip anything that is no longer news.

headline: the notification text in your own words, one plain factual sentence under 100 characters, no clickbait, no emoji, no "BREAKING". Say nothing the headline and preview don't say.
reason: one short sentence on why it clears the bar, or why nothing does.`;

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

async function saveSeen(keys: string[], now: Date) {
  const value = JSON.stringify(keys.slice(-SEEN_MAX));
  const updated = await db
    .updateTable("appSettings")
    .set({ value, updatedAt: now })
    .where("key", "=", SEEN_KEY)
    .executeTakeFirst();
  if (Number(updated.numUpdatedRows) === 0) await db.insertInto("appSettings").values({ key: SEEN_KEY, value }).execute();
}

/**
 * Scheduled every 15 minutes: AI reads the newest Top, Politics and Economy headlines (each story judged once) and
 * picks at most one truly major story. It goes to devices with breaking alerts on, never between 10 PM and 7 AM local
 * time, at most 2 a day per device and 3 a day for the app, at least 90 minutes apart. The tap opens the story's page.
 */
export async function breakingDispatch() {
  const now = new Date();
  const recent = await db
    .selectFrom("breakingAlerts")
    .select(["headline", "sentAt"])
    .where("sentAt", ">", new Date(now.getTime() - 864e5))
    .orderBy("sentAt", "desc")
    .execute();
  if (recent.length >= APP_DAILY) return console.log("Breaking: daily limit reached");
  if (recent[0] && now.getTime() - new Date(recent[0].sentAt).getTime() < MIN_GAP_MS) {
    return console.log("Breaking: too soon after the last alert");
  }

  const seenRow = await db.selectFrom("appSettings").select("value").where("key", "=", SEEN_KEY).executeTakeFirst();
  let seen: string[] = [];
  try {
    const parsed = JSON.parse(seenRow?.value ?? "[]") as unknown;
    if (Array.isArray(parsed)) seen = parsed.filter((x): x is string => typeof x === "string");
  } catch {
    seen = [];
  }
  const seenSet = new Set(seen);

  const lists = await Promise.all(
    SECTIONS.map(async (section) => {
      try {
        return (await fetchCategoryNews(section.id)).stories.map((story) => ({ story, section }));
      } catch {
        return [] as { story: Story; section: (typeof SECTIONS)[number] }[];
      }
    }),
  );
  const candidates: { story: Story; section: (typeof SECTIONS)[number]; key: string; minutes: number }[] = [];
  const keys = new Set<string>();
  for (const item of lists.flat()) {
    const time = item.story.publishedAt ? Date.parse(item.story.publishedAt) : NaN;
    if (!Number.isFinite(time) || now.getTime() - time > FRESH_MS) continue;
    const key = storyKey(item.story.link);
    if (seenSet.has(key) || keys.has(key)) continue;
    keys.add(key);
    candidates.push({ ...item, key, minutes: Math.max(0, Math.round((now.getTime() - time) / 60000)) });
  }
  candidates.sort((a, b) => a.minutes - b.minutes);
  const batch = candidates.slice(0, MAX_CANDIDATES);
  if (batch.length === 0) return console.log("Breaking: nothing new");

  // Each story is judged once, whatever the verdict.
  await saveSeen([...seen, ...batch.map((c) => c.key)], now);

  let verdict: { pick: number; headline: string; reason: string };
  try {
    const numbered = batch
      .map(
        (c, i) =>
          `[${i}] ${c.section.label} | ${c.story.source} | ${c.minutes} min ago | ${c.story.title}${c.story.snippet ? ` — ${c.story.snippet.slice(0, 180)}` : ""}`,
      )
      .join("\n");
    const { data } = await flootAiJson<{ pick: number; headline: string; reason: string }>({
      name: "breaking_pick",
      instructions: INSTRUCTIONS,
      input: `Alerts already sent in the last 24 hours:\n${recent.map((r) => `- ${r.headline}`).join("\n") || "(none)"}\n\nNew headlines:\n${numbered}`,
      schema: {
        type: "object",
        additionalProperties: false,
        required: ["pick", "headline", "reason"],
        properties: { pick: { type: "integer" }, headline: { type: "string" }, reason: { type: "string" } },
      },
      effort: "low",
      maxOutputTokens: 600,
    });
    verdict = data;
  } catch (error) {
    return console.error("Breaking: AI check failed", error instanceof Error ? error.message : error);
  }

  const chosen = Number.isInteger(verdict.pick) ? batch[verdict.pick] : undefined;
  if (!chosen) return console.log(`Breaking: none of ${batch.length} (${verdict.reason})`);
  const headline = (verdict.headline.trim() || chosen.story.title).slice(0, 140);

  const rows = await db
    .selectFrom("pushSubscriptions")
    .select(["identity", "subscription", "timezone", "breakingDay", "breakingSent"])
    .where("breakingAlerts", "=", true)
    .execute();
  const due: { identity: string; subscription: unknown; day: string; count: number }[] = [];
  for (const r of rows) {
    const local = localNow(r.timezone, now);
    if (local.hour >= QUIET_FROM || local.hour < QUIET_UNTIL) continue;
    const sentToday = r.breakingDay === local.day ? r.breakingSent : 0;
    if (sentToday >= PER_DEVICE_DAILY) continue;
    due.push({ identity: r.identity, subscription: r.subscription, day: local.day, count: sentToday + 1 });
  }
  // Everyone in quiet hours or at their daily limit: don't spend the app's daily alerts on nobody.
  if (due.length === 0) return console.log(`Breaking: "${headline}" picked, but no device is due right now`);

  // Claim it first, so two overlapping runs never send the same alert.
  const claimed = await db
    .insertInto("breakingAlerts")
    .values({ storyKey: chosen.key, category: chosen.section.id, title: chosen.story.title, headline, link: chosen.story.link })
    .onConflict((oc) => oc.column("storyKey").doNothing())
    .executeTakeFirst();
  if (Number(claimed.numInsertedOrUpdatedRows ?? 0) === 0) return;

  // The tap opens the story's Daily Pulse page, so save it there now.
  await lookupSharedStory(chosen.key, chosen.section.id, chosen.story).catch(() => null);
  const url = `/story?k=${chosen.key}&s=${chosen.section.id}`;

  let delivered = 0;
  for (let i = 0; i < due.length; i += BATCH) {
    const group = due.slice(i, i + BATCH);
    const results = await sendPushNotifications(
      group.map((r) => r.subscription as never),
      { title: "⚡ Breaking news", body: headline, url, tag: `breaking-${chosen.key}`, urgency: "high", ttl: 3 * 3600 },
    );
    const gone: string[] = [];
    const counted = new Map<string, string[]>();
    group.forEach((r, j) => {
      const res = results[j];
      if (res?.gone) gone.push(r.identity);
      else if (res?.success) {
        delivered += 1;
        const groupKey = `${r.day}|${r.count}`;
        counted.set(groupKey, [...(counted.get(groupKey) ?? []), r.identity]);
      }
    });
    for (const [groupKey, identities] of counted) {
      const [day, count] = groupKey.split("|");
      await db
        .updateTable("pushSubscriptions")
        .set({ breakingDay: day, breakingSent: Number(count) })
        .where("identity", "in", identities)
        .execute();
    }
    if (gone.length) await db.deleteFrom("pushSubscriptions").where("identity", "in", gone).execute();
  }
  await db.updateTable("breakingAlerts").set({ recipients: delivered }).where("storyKey", "=", chosen.key).execute();
  console.log(`Breaking: "${headline}" to ${delivered}/${due.length} devices (${verdict.reason})`);
}