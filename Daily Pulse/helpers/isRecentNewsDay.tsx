import { newsDay } from "./newsDay";

/** Server-side guard: only today's or yesterday's date (US Eastern) may create or read daily content. */
export function isRecentNewsDay(date: string): boolean {
  const now = Date.now();
  return date === newsDay(new Date(now)) || date === newsDay(new Date(now - 24 * 60 * 60 * 1000));
}