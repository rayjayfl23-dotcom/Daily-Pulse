import { deviceId } from "./deviceId";

const PREFS_KEY = "dailypulse.pushPrefs";
const PROGRESS_KEY = "dailypulse.progress";

/** What the server needs to time this device's alerts: its id, time zone, alert choices and streak. */
export function pushDeviceState(): {
  deviceId: string;
  timezone: string;
  morning: boolean;
  streakAlerts: boolean;
  breakingAlerts: boolean;
  streak: number;
  lastActiveDay: string | null;
} {
  let morning = true;
  let streakAlerts = true;
  let breakingAlerts = true;
  let streak = 0;
  let lastActiveDay: string | null = null;
  try {
    const prefs = JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? "{}") as {
      morning?: unknown;
      streakAlerts?: unknown;
      breaking?: unknown;
    };
    if (typeof prefs.morning === "boolean") morning = prefs.morning;
    if (typeof prefs.streakAlerts === "boolean") streakAlerts = prefs.streakAlerts;
    if (typeof prefs.breaking === "boolean") breakingAlerts = prefs.breaking;
    const progress = JSON.parse(window.localStorage.getItem(PROGRESS_KEY) ?? "{}") as { streak?: unknown; lastActiveDay?: unknown };
    streak = Math.max(0, Math.floor(Number(progress.streak) || 0));
    if (typeof progress.lastActiveDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(progress.lastActiveDay)) {
      lastActiveDay = progress.lastActiveDay;
    }
  } catch {
    // storage unavailable: defaults
  }
  let timezone = "America/New_York";
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || timezone;
  } catch {
    // keep the default
  }
  return { deviceId: deviceId(), timezone, morning, streakAlerts, breakingAlerts, streak, lastActiveDay };
}