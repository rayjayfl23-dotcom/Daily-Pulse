import { useEffect, useState } from "react";

function msUntilEasternMidnight(): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const elapsed = (get("hour") * 3600 + get("minute") * 60 + get("second")) * 1000;
  return Math.max(0, 24 * 3600 * 1000 - elapsed);
}

/** "5h 12m" until the next daily poll (midnight US Eastern). Ticks every 30 s; no network. */
export function useCountdownToNewsDay(): string {
  const [ms, setMs] = useState(() => msUntilEasternMidnight());
  useEffect(() => {
    const id = window.setInterval(() => setMs(msUntilEasternMidnight()), 30 * 1000);
    return () => window.clearInterval(id);
  }, []);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}