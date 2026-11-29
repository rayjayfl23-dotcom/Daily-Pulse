export type PulseStats = {
  reads: number;
  explains: number;
  swipes: number;
  reactions: number;
  quizzes: number;
  perfectQuizzes: number;
  polls: number;
  saves: number;
  asks: number;
  stories: number;
};

export type PulseState = {
  xp: number;
  streak: number;
  bestStreak: number;
  lastActiveDay: string | null;
  activeDays: number;
  stats: PulseStats;
  sections: string[];
  nightOwl: boolean;
  earlyBird: boolean;
  /** Story circles watched today. */
  storiesSeen: { day: string; sections: string[] };
  /** XP from swipes today (capped). */
  swipeXpToday: { day: string; xp: number };
  quizHistory: { day: string; score: number; total: number }[];
  pollDays: string[];
};

type Level = { level: number; name: string; minXp: number };
type Badge = { id: string; emoji: string; name: string; description: string; earned: (s: PulseState) => boolean };

const LEVELS: Level[] = [
  { level: 1, name: "Newcomer", minXp: 0 },
  { level: 2, name: "Reader", minXp: 50 },
  { level: 3, name: "Regular", minXp: 150 },
  { level: 4, name: "Informed", minXp: 300 },
  { level: 5, name: "Insider", minXp: 500 },
  { level: 6, name: "Analyst", minXp: 800 },
  { level: 7, name: "Correspondent", minXp: 1200 },
  { level: 8, name: "Editor", minXp: 1700 },
  { level: 9, name: "Anchor", minXp: 2300 },
  { level: 10, name: "Oracle", minXp: 3000 },
  { level: 11, name: "Legend", minXp: 4000 },
];

const BADGES: Badge[] = [
  { id: "first-read", emoji: "📖", name: "First Pulse", description: "Open your first story", earned: (s) => s.stats.reads >= 1 },
  { id: "streak-3", emoji: "🔥", name: "On Fire", description: "3-day streak", earned: (s) => s.bestStreak >= 3 },
  { id: "streak-7", emoji: "⚡", name: "Week Warrior", description: "7-day streak", earned: (s) => s.bestStreak >= 7 },
  { id: "streak-30", emoji: "👑", name: "Unstoppable", description: "30-day streak", earned: (s) => s.bestStreak >= 30 },
  { id: "explainer", emoji: "✨", name: "Curious Mind", description: "Tap AI Brief on 10 stories", earned: (s) => s.stats.explains >= 10 },
  { id: "swiper", emoji: "🌀", name: "Swipe Machine", description: "Swipe through 100 stories", earned: (s) => s.stats.swipes >= 100 },
  { id: "reactor", emoji: "💬", name: "Hot Takes", description: "React to 25 stories", earned: (s) => s.stats.reactions >= 25 },
  { id: "curator", emoji: "🔖", name: "Curator", description: "Save 10 stories", earned: (s) => s.stats.saves >= 10 },
  { id: "explorer", emoji: "🧭", name: "Explorer", description: "Visit 8 sections", earned: (s) => s.sections.length >= 8 },
  { id: "asker", emoji: "🤖", name: "Ask Anything", description: "Ask Pulse 5 questions", earned: (s) => s.stats.asks >= 5 },
  { id: "night-owl", emoji: "🦉", name: "Night Owl", description: "Read after 11 pm", earned: (s) => s.nightOwl },
  { id: "early-bird", emoji: "🌅", name: "Early Bird", description: "Read before 7 am", earned: (s) => s.earlyBird },
];

function levelFor(xp: number) {
  let current = LEVELS[0];
  for (const l of LEVELS) if (xp >= l.minXp) current = l;
  const next = LEVELS.find((l) => l.minXp > xp) ?? null;
  const progress = next ? (xp - current.minXp) / (next.minXp - current.minXp) : 1;
  return { ...current, next, progress };
}

/** Levels, badges and the XP rules of the Daily Pulse progress system. */
export const pulseLevels = { levels: LEVELS, badges: BADGES, levelFor };