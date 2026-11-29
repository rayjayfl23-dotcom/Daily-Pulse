import type { ScoreGame } from "../endpoints/scores_GET.schema";
import { newsDay } from "./newsDay";

const BASE = "https://www.thesportsdb.com/api";

/** TheSportsDB league ids. */
const LEAGUES: { id: string; label: string }[] = [
  { id: "4391", label: "NFL" },
  { id: "4387", label: "NBA" },
  { id: "4424", label: "MLB" },
  { id: "4380", label: "NHL" },
  { id: "4328", label: "EPL" },
  { id: "4346", label: "MLS" },
];
const LABEL = new Map(LEAGUES.map((l) => [l.id, l.label]));

type RawEvent = {
  idEvent?: string | null;
  idLeague?: string | null;
  strHomeTeam?: string | null;
  strAwayTeam?: string | null;
  intHomeScore?: string | number | null;
  intAwayScore?: string | number | null;
  strStatus?: string | null;
  strProgress?: string | null;
  strTimestamp?: string | null;
  dateEvent?: string | null;
  strTime?: string | null;
  strPostponed?: string | null;
};

const FINAL = /^(ft|aet|aot|ap|pen|ft\/ot|match finished|finished|final|after over ?time|after extra time|after penalties)/i;
const PRE = /^(ns|not started|tbd|scheduled|time to be defined)?$/i;
const NICE: Record<string, string> = { HT: "Half", "1H": "1st half", "2H": "2nd half", ET: "Extra time", OT: "OT", BT: "Break" };

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function startOf(e: RawEvent): string | null {
  const raw = e.strTimestamp || (e.dateEvent && e.strTime ? `${e.dateEvent}T${e.strTime}` : null);
  if (!raw) return null;
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(raw) ? raw : `${raw}Z`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function toGame(e: RawEvent): ScoreGame | null {
  const league = e.idLeague ? LABEL.get(String(e.idLeague)) : undefined;
  if (!e.idEvent || !league || !e.strHomeTeam || !e.strAwayTeam) return null;
  const statusRaw = (e.strStatus ?? "").trim();
  const home = num(e.intHomeScore);
  const away = num(e.intAwayScore);
  let state: ScoreGame["state"];
  let status = "";
  if ((e.strPostponed ?? "").toLowerCase() === "yes" || /postpon|cancel|abandon/i.test(statusRaw)) {
    state = "pre";
    status = /cancel/i.test(statusRaw) ? "Canceled" : "Postponed";
  } else if (FINAL.test(statusRaw)) {
    state = "final";
    status = /ot|over ?time/i.test(statusRaw) ? "Final/OT" : "Final";
  } else if (PRE.test(statusRaw) && home === null && away === null) {
    state = "pre";
  } else {
    state = "live";
    const progress = (e.strProgress ?? "").trim();
    status = [NICE[statusRaw] ?? statusRaw, progress && progress !== statusRaw ? progress : ""].filter(Boolean).join(" · ") || "Live";
  }
  return {
    id: String(e.idEvent),
    league,
    home: { name: e.strHomeTeam, score: state === "pre" ? null : home },
    away: { name: e.strAwayTeam, score: state === "pre" ? null : away },
    state,
    status,
    startsAt: startOf(e),
  };
}

async function getJson(url: string, headers: Record<string, string> = {}): Promise<unknown> {
  const r = await fetch(url, { headers: { Accept: "application/json", ...headers }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`TheSportsDB answered ${r.status}`);
  return r.json();
}

function shiftDay(day: string, days: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// A warm server reuses its last answer for a minute, and keeps it when TheSportsDB rate-limits a refresh.
let lastGood: { at: number; games: ScoreGame[] } | null = null;

/**
 * Server-side: today's games (US Eastern day) in the big US leagues and top soccer, plus last night's
 * finals, with live scores laid over them. Team names and scores only, no logos.
 */
export async function fetchScores(apiKey: string, premium: boolean): Promise<ScoreGame[]> {
  if (lastGood && Date.now() - lastGood.at < 60_000) return lastGood.games;
  const today = newsDay();
  const yesterday = shiftDay(today, -1);
  const etHour = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", hourCycle: "h23" }).format(new Date()),
  );
  // TheSportsDB dates games by UTC, so an evening game in the US sits on the next UTC day.
  // Last night's late finals (yesterday's UTC list) are only worth a call before noon Eastern.
  const utcDays = [...(etHour < 12 ? [yesterday] : []), today, shiftDay(today, 1)];
  let failures = 0;

  const lists = await Promise.all(
    LEAGUES.flatMap((l) =>
      utcDays.map((d) =>
        getJson(`${BASE}/v1/json/${encodeURIComponent(apiKey)}/eventsday.php?d=${d}&l=${l.id}`)
          .then((j) => ((j as { events?: RawEvent[] | null }).events ?? []) as RawEvent[])
          .catch((error) => {
            failures += 1;
            console.error(`Scores ${l.label} ${d} failed:`, error instanceof Error ? error.message : error);
            return [] as RawEvent[];
          }),
      ),
    ),
  );
  // A partly failed refresh (usually a rate limit) keeps the last full answer for up to 15 minutes.
  if (failures > 0 && lastGood && Date.now() - lastGood.at < 15 * 60_000) return lastGood.games;
  const byId = new Map<string, RawEvent>();
  for (const e of lists.flat()) if (e.idEvent) byId.set(String(e.idEvent), e);

  // Live scores (premium only) are fresher than the day lists: lay them over.
  if (premium) {
    try {
      const live = (await getJson(`${BASE}/v2/json/livescore/all`, { "X-API-KEY": apiKey })) as Record<string, unknown>;
      const rows = (Object.values(live).find(Array.isArray) ?? []) as RawEvent[];
      for (const l of rows) {
        if (!l.idEvent) continue;
        const base = byId.get(String(l.idEvent));
        if (base) byId.set(String(l.idEvent), { ...base, ...Object.fromEntries(Object.entries(l).filter(([, v]) => v !== null && v !== "")) });
      }
    } catch (error) {
      console.error("Live scores failed:", error instanceof Error ? error.message : error);
    }
  }

  const etDay = (iso: string | null) => (iso ? newsDay(new Date(iso)) : null);
  const games = [...byId.values()]
    .map(toGame)
    .filter((g): g is ScoreGame => !!g)
    .filter((g) => {
      const day = etDay(g.startsAt);
      return day === today || (day === yesterday && g.state === "final");
    });

  const rank = { live: 0, pre: 1, final: 2 } as const;
  games.sort((a, b) => {
    if (a.state !== b.state) return rank[a.state] - rank[b.state];
    const ta = a.startsAt ? Date.parse(a.startsAt) : 0;
    const tb = b.startsAt ? Date.parse(b.startsAt) : 0;
    return a.state === "final" ? tb - ta : ta - tb;
  });
  const result = games.slice(0, 40);
  if (failures === 0) lastGood = { at: Date.now(), games: result };
  return result;
}