const KEY = "dailypulse.device";
let memo: string | null = null;

function uuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Fallback: RFC 4122 v4 from Math.random
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** A random, anonymous id for this install (no account). Lets reactions, votes and quiz scores count once per device. */
export function deviceId(): string {
  if (memo) return memo;
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved && /^[0-9a-f-]{36}$/i.test(saved)) return (memo = saved);
    const fresh = uuid();
    window.localStorage.setItem(KEY, fresh);
    return (memo = fresh);
  } catch {
    return (memo = uuid());
  }
}