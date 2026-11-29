import { useCallback, useSyncExternalStore } from "react";
import { pulseLevels, PulseState } from "./pulseLevels";
import { newsDay } from "./newsDay";
import { toast } from "./toast";
import { syncPushActivity } from "./syncPushActivity";

export type PulseEvent =
  | "read"
  | "explain"
  | "swipe"
  | "react"
  | "quiz"
  | "poll"
  | "save"
  | "ask"
  | "section"
  | "story";

const KEY = "dailypulse.progress";
const SWIPE_XP_CAP = 40;
const XP: Record<PulseEvent, number> = {
  read: 5,
  explain: 8,
  swipe: 1,
  react: 2,
  quiz: 10,
  poll: 5,
  save: 2,
  ask: 6,
  section: 0,
  story: 2,
};
const CHECK_IN_XP = 10;

const EMPTY: PulseState = {
  xp: 0,
  streak: 0,
  bestStreak: 0,
  lastActiveDay: null,
  activeDays: 0,
  stats: { reads: 0, explains: 0, swipes: 0, reactions: 0, quizzes: 0, perfectQuizzes: 0, polls: 0, saves: 0, asks: 0, stories: 0 },
  sections: [],
  nightOwl: false,
  earlyBird: false,
  storiesSeen: { day: "", sections: [] },
  swipeXpToday: { day: "", xp: 0 },
  quizHistory: [],
  pollDays: [],
};

const listeners = new Set<() => void>();
let cache: PulseState | null = null;

function read(): PulseState {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<PulseState>) : {};
    cache = { ...EMPTY, ...parsed, stats: { ...EMPTY.stats, ...(parsed.stats ?? {}) } };
  } catch {
    cache = EMPTY;
  }
  // A streak is only alive if the last active day was today or yesterday.
  const today = newsDay();
  const yesterday = newsDay(new Date(Date.now() - 864e5));
  if (cache.lastActiveDay && cache.lastActiveDay !== today && cache.lastActiveDay !== yesterday && cache.streak !== 0) {
    cache = { ...cache, streak: 0 };
  }
  return cache;
}

function write(next: PulseState) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage unavailable: progress lasts for this visit only
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

// A cloud restore (helpers/useCloudBackup) rewrote this device's copy: re-read it.
if (typeof window !== "undefined") {
  window.addEventListener("dailypulse:restored", () => {
    cache = null;
    listeners.forEach((l) => l());
  });
}

function applyEvent(prev: PulseState, event: PulseEvent, detail?: { section?: string; score?: number; total?: number }) {
  const now = new Date();
  const today = newsDay(now);
  const yesterday = newsDay(new Date(now.getTime() - 864e5));
  const s: PulseState = { ...prev, stats: { ...prev.stats } };
  let gained = 0;

  // Daily check-in: any activity keeps the streak going.
  if (s.lastActiveDay !== today) {
    s.streak = s.lastActiveDay === yesterday ? s.streak + 1 : 1;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
    s.activeDays += 1;
    s.lastActiveDay = today;
    gained += CHECK_IN_XP;
  }

  switch (event) {
    case "read": {
      s.stats.reads += 1;
      const hour = now.getHours();
      if (hour >= 23 || hour < 4) s.nightOwl = true;
      if (hour >= 4 && hour < 7) s.earlyBird = true;
      break;
    }
    case "explain":
      s.stats.explains += 1;
      break;
    case "swipe": {
      s.stats.swipes += 1;
      const used = s.swipeXpToday.day === today ? s.swipeXpToday.xp : 0;
      const add = used < SWIPE_XP_CAP ? XP.swipe : 0;
      s.swipeXpToday = { day: today, xp: used + add };
      gained += add;
      break;
    }
    case "react":
      s.stats.reactions += 1;
      break;
    case "quiz": {
      if (s.quizHistory.some((q) => q.day === today)) return { next: prev, gained: 0 };
      const score = detail?.score ?? 0;
      const total = detail?.total ?? 5;
      s.stats.quizzes += 1;
      if (score === total) s.stats.perfectQuizzes += 1;
      s.quizHistory = [{ day: today, score, total }, ...s.quizHistory].slice(0, 30);
      gained += score * 5 + (score === total ? 20 : 0);
      break;
    }
    case "poll":
      if (s.pollDays.includes(today)) return { next: prev, gained: 0 };
      s.stats.polls += 1;
      s.pollDays = [today, ...s.pollDays].slice(0, 30);
      break;
    case "save":
      s.stats.saves += 1;
      break;
    case "ask":
      s.stats.asks += 1;
      break;
    case "section":
      if (detail?.section && !s.sections.includes(detail.section)) s.sections = [...s.sections, detail.section];
      break;
    case "story": {
      const seen = s.storiesSeen.day === today ? s.storiesSeen.sections : [];
      if (detail?.section && !seen.includes(detail.section)) {
        s.storiesSeen = { day: today, sections: [...seen, detail.section] };
        s.stats.stories += 1;
      } else {
        return { next: prev, gained: 0 };
      }
      break;
    }
  }
  if (event !== "swipe") gained += XP[event];
  s.xp += gained;
  return { next: s, gained };
}

/** The reader's streak, XP, level and badges (kept on this device), and `record` to log activity. */
export function usePulseProgress() {
  const state = useSyncExternalStore(subscribe, read, () => EMPTY);

  const record = useCallback((event: PulseEvent, detail?: { section?: string; score?: number; total?: number }) => {
    const prev = read();
    const { next, gained } = applyEvent(prev, event, detail);
    if (next === prev) return 0;
    write(next);
    // First activity of the day: the streak saver must know this device already read today.
    if (prev.lastActiveDay !== next.lastActiveDay) syncPushActivity();

    const before = pulseLevels.levelFor(prev.xp);
    const after = pulseLevels.levelFor(next.xp);
    if (after.level > before.level) {
      toast.success(`Level ${after.level}: ${after.name}`, { description: "You leveled up! Keep your streak going.", icon: "🚀" });
    }
    for (const b of pulseLevels.badges) {
      if (!b.earned(prev) && b.earned(next)) toast(`${b.emoji} Badge unlocked: ${b.name}`, { description: b.description });
    }
    if (prev.lastActiveDay !== next.lastActiveDay && next.streak > 1) {
      toast(`🔥 ${next.streak}-day streak!`, { description: "Come back tomorrow to keep it alive." });
    }
    return gained;
  }, []);

  return { state, record, level: pulseLevels.levelFor(state.xp) };
}