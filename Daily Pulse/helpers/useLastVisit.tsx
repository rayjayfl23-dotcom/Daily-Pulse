import { useEffect, useState } from "react";

const KEY = "dailypulse.lastSeenAt";
const AWAY_MS = 3 * 60 * 60 * 1000;

function read(): number | null {
  try {
    const v = Number(window.localStorage.getItem(KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

function mark() {
  try {
    window.localStorage.setItem(KEY, String(Date.now()));
  } catch {
    // storage unavailable
  }
}

// Kept for the app session, so the strip stays put when Home remounts after a tab switch.
let away: number | null = null;
let started = false;
const listeners = new Set<(since: number | null) => void>();

/** If the stored last-seen time is 3+ hours old, that's the visit to catch up on. Then marks "seen now". */
function checkAway() {
  const last = read();
  if (last != null && Date.now() - last >= AWAY_MS) {
    away = last;
    listeners.forEach((l) => l(last));
  }
  mark();
}

/** Once per app load: keeps the last-seen time fresh on every page while the app is open, and checks on resume. */
function start() {
  if (started) return;
  started = true;
  window.setInterval(mark, 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") mark();
    else checkAway();
  });
}

/**
 * When the reader comes back after 3+ hours away from the app (a new launch, or the app returning from the
 * background): when they were last here. Otherwise null. The last-seen time is stored on the device.
 */
export function useLastVisit(): number | null {
  const [since, setSince] = useState<number | null>(null);

  useEffect(() => {
    listeners.add(setSince);
    checkAway();
    start();
    setSince(away);
    return () => {
      listeners.delete(setSince);
    };
  }, []);

  return since;
}
