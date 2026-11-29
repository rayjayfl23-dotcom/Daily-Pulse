import { XMLParser } from "fast-xml-parser";
import type { CategoryId } from "../endpoints/news_GET.schema";
import type { OutputType, WatchVideo } from "../endpoints/videos_GET.schema";
import { videoChannels, type VideoChannel } from "./videoChannels";

const SHORTS_LIMIT = 36;
const VIDEOS_LIMIT = 30;
const SHORTS_PER_CHANNEL = 6;
const VIDEOS_PER_CHANNEL = 5;
const WARM_TTL_MS = 10 * 60 * 1000;

// parseTagValue off: a video id made only of digits must stay a string.
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
  parseTagValue: false,
});

type Node = Record<string, unknown>;

const toArray = (value: unknown): unknown[] => (value == null ? [] : Array.isArray(value) ? value : [value]);

const textOf = (value: unknown): string => {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return textOf(value[0]);
  if (typeof value === "object" && (value as Node)["#text"] != null) return String((value as Node)["#text"]);
  return "";
};

const attr = (value: unknown, name: string): string => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const v = (value as Node)[`@_${name}`];
    return v == null ? "" : String(v);
  }
  return "";
};

/** Drops hashtags (#shorts, #news…) from a title, keeping the original if nothing else is left. */
const cleanTitle = (raw: string): string => {
  const cleaned = raw.replace(/(^|\s)#[\p{L}\p{N}_]+/gu, " ").replace(/\s+/g, " ").trim();
  return cleaned || raw.trim();
};

// Long reruns that channels stream into their uploads; not news clips.
const SKIP_TITLE = /\b(marathon|full episodes?)\b/i;

function parsePlaylist(xml: string, channel: VideoChannel, kind: WatchVideo["kind"], category: CategoryId): WatchVideo[] {
  const feed = (parser.parse(xml) as Node).feed as Node | undefined;
  if (!feed) return [];
  const out: WatchVideo[] = [];
  for (const raw of toArray(feed.entry)) {
    const entry = raw as Node;
    const id = textOf(entry["yt:videoId"]).trim();
    if (!/^[\w-]{11}$/.test(id)) continue;
    const group = (entry["media:group"] ?? {}) as Node;
    const community = (group["media:community"] ?? {}) as Node;
    const viewsText = attr(community["media:statistics"], "views");
    const views = viewsText === "" ? null : Number(viewsText);
    // 0 views: a premiere or stream that hasn't started yet.
    if (views === 0) continue;
    const title = cleanTitle(textOf(entry.title) || textOf(group["media:title"]));
    if (!title || SKIP_TITLE.test(title)) continue;
    const published = new Date(textOf(entry.published));
    out.push({
      id,
      kind,
      category,
      title,
      channel: channel.name,
      channelId: channel.id,
      publishedAt: Number.isNaN(published.getTime()) ? null : published.toISOString(),
      views: Number.isFinite(views) ? views : null,
      // Shorts get the vertical frame; full videos the 16:9 one.
      thumbnailUrl:
        kind === "short" ? `https://i.ytimg.com/vi/${id}/oar2.jpg` : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      url: kind === "short" ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
    });
  }
  return out;
}

async function fetchPlaylist(channel: VideoChannel, kind: WatchVideo["kind"], category: CategoryId) {
  const playlistId = `${kind === "short" ? "UUSH" : "UULF"}${channel.id.slice(2)}`;
  const response = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${playlistId}`, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; DailyPulse/1.0; +news aggregator)",
      Accept: "application/atom+xml, application/xml;q=0.9, */*;q=0.8",
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return parsePlaylist(await response.text(), channel, kind, category);
}

const timeOf = (v: WatchVideo) => (v.publishedAt ? new Date(v.publishedAt).getTime() : 0);

/** Newest first, at most `perChannel` from one channel, and no channel twice in a row when another is close behind. */
function diversify(list: WatchVideo[], perChannel: number, limit: number): WatchVideo[] {
  const counts = new Map<string, number>();
  const pool = [...list]
    .sort((a, b) => timeOf(b) - timeOf(a))
    .filter((v) => {
      const n = counts.get(v.channelId) ?? 0;
      if (n >= perChannel) return false;
      counts.set(v.channelId, n + 1);
      return true;
    });
  const out: WatchVideo[] = [];
  while (pool.length && out.length < limit) {
    const last = out[out.length - 1]?.channelId;
    let index = pool.findIndex((v, i) => i < 4 && v.channelId !== last);
    if (index < 0) index = 0;
    out.push(pool.splice(index, 1)[0]);
  }
  return out;
}

// Warm-server cache only (serverless instances come and go); the CDN in front of /_api/videos does the real caching.
const warm = new Map<CategoryId, { at: number; data: OutputType }>();

/** Server-side: the newest Shorts and full-length videos from a section's publisher channels. */
export async function fetchCategoryVideos(category: CategoryId): Promise<OutputType> {
  const hit = warm.get(category);
  if (hit && Date.now() - hit.at < WARM_TTL_MS) return hit.data;

  const section = videoChannels[category];
  const results = await Promise.all(
    section.channels.map(async (channel) => {
      const [shorts, videos] = await Promise.all(
        (["short", "video"] as const).map((kind) =>
          fetchPlaylist(channel, kind, category).catch((error) => {
            console.error(`Video feed failed: ${channel.name} ${kind}`, error instanceof Error ? error.message : error);
            return null;
          }),
        ),
      );
      return { channel, shorts: shorts ?? [], videos: videos ?? [], ok: shorts != null || videos != null };
    }),
  );

  const now = Date.now();
  const oldest = now - section.maxAgeDays * 864e5;
  const fresh = (v: WatchVideo) => {
    const t = timeOf(v);
    return t >= oldest && t <= now + 60 * 60 * 1000;
  };

  const data: OutputType = {
    category,
    shorts: diversify(results.flatMap((r) => r.shorts).filter(fresh), SHORTS_PER_CHANNEL, SHORTS_LIMIT),
    videos: diversify(results.flatMap((r) => r.videos).filter(fresh), VIDEOS_PER_CHANNEL, VIDEOS_LIMIT),
    sources: results.map((r) => ({ name: r.channel.name, ok: r.ok })),
    fetchedAt: new Date().toISOString(),
  };
  if (data.sources.some((s) => s.ok)) warm.set(category, { at: now, data });
  return data;
}
