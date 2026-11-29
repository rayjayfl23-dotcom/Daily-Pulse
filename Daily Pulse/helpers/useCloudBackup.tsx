import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useAuth } from "./useAuth";
import { getBackup, type BackupData } from "../endpoints/backup_GET.schema";
import { postBackup } from "../endpoints/backup_POST.schema";
import { syncPushActivity } from "./syncPushActivity";
import { toast } from "./toast";

/** The device's localStorage keys a backup carries. */
const KEYS = {
  progress: "dailypulse.progress",
  saved: "dailypulse.saved",
  following: "dailypulse.following",
  interests: "dailypulse.interests",
} as const;
type Field = keyof typeof KEYS;
type Status = { state: "off" | "syncing" | "ok" | "error"; lastBackupAt: string | null };

const SERVER_STATUS: Status = { state: "off", lastBackupAt: null };
let status: Status = SERVER_STATUS;
const listeners = new Set<() => void>();
let userId: number | null = null;
let lastSent = "";
let started = false;

function emit(patch: Partial<Status>) {
  status = { ...status, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readLocal(): BackupData {
  const out: Record<string, unknown> = {};
  for (const [field, key] of Object.entries(KEYS) as [Field, string][]) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) out[field] = JSON.parse(raw);
    } catch {
      // unreadable: leave it out
    }
  }
  return out as BackupData;
}

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const xpOf = (v: unknown) => {
  const n = Number((v as { xp?: unknown } | null | undefined)?.xp);
  return Number.isFinite(n) ? n : -1;
};

/** Device + cloud: the progress with more XP wins; saved stories, sections and topics are combined. */
function merge(local: BackupData, remote: BackupData): BackupData {
  const out: BackupData = {};
  const progress = remote.progress && xpOf(remote.progress) > xpOf(local.progress) ? remote.progress : (local.progress ?? remote.progress);
  if (progress !== undefined) out.progress = progress;

  const saved = new Map<string, { link: string; savedAt?: string }>();
  for (const s of [...list(local.saved), ...list(remote.saved)]) {
    const item = s as { link?: unknown; savedAt?: string };
    if (typeof item?.link === "string" && !saved.has(item.link)) saved.set(item.link, item as { link: string; savedAt?: string });
  }
  if (saved.size) {
    out.saved = [...saved.values()].sort((a, b) => String(b.savedAt ?? "").localeCompare(String(a.savedAt ?? ""))).slice(0, 100);
  }

  const following = [...new Set([...list(local.following), ...list(remote.following)].filter((x): x is string => typeof x === "string"))];
  if (following.length) out.following = following;

  const seen = new Set<string>();
  const interests: string[] = [];
  for (const t of [...list(local.interests), ...list(remote.interests)]) {
    if (typeof t !== "string" || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    interests.push(t);
  }
  if (interests.length) out.interests = interests.slice(0, 6);
  return out;
}

/** Writes what changed and tells the progress, saved and following stores to re-read. */
function writeLocal(data: BackupData): boolean {
  let changed = false;
  for (const [field, key] of Object.entries(KEYS) as [Field, string][]) {
    if (data[field] === undefined) continue;
    const next = JSON.stringify(data[field]);
    try {
      if (window.localStorage.getItem(key) !== next) {
        window.localStorage.setItem(key, next);
        changed = true;
      }
    } catch {
      // storage unavailable
    }
  }
  if (changed) window.dispatchEvent(new Event("dailypulse:restored"));
  return changed;
}

async function upload(force = false) {
  if (userId == null) return;
  const data = readLocal();
  const json = JSON.stringify(data);
  if (!force && json === lastSent) return;
  emit({ state: "syncing" });
  try {
    const { updatedAt } = await postBackup({ data });
    lastSent = json;
    emit({ state: "ok", lastBackupAt: updatedAt });
  } catch {
    emit({ state: "error" });
  }
}

async function restore(id: number) {
  userId = id;
  emit({ state: "syncing" });
  try {
    const remote = await getBackup();
    if (userId !== id) return;
    const changed = writeLocal(remote.data ? merge(readLocal(), remote.data) : readLocal());
    if (changed) {
      syncPushActivity();
      toast.success("Your Pulse is restored", { description: "Streak, XP, badges and saved stories from your account." });
    }
    if (remote.updatedAt) emit({ lastBackupAt: remote.updatedAt });
    await upload(true);
  } catch {
    emit({ state: "error" });
  }
}

function start() {
  if (started) return;
  started = true;
  // Only sends when something changed since the last backup.
  window.setInterval(() => void upload(), 10 * 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void upload();
  });
}

/**
 * Optional cloud backup for signed-in readers: on sign-in, the account's backup is merged into this device (and the
 * result saved back); after that, changes are backed up when the app goes to the background and every 10 minutes.
 * Signing out keeps everything on the device. Used once in AppShell; Me reads the status and "Back up now".
 */
export function useCloudBackup() {
  const { authState } = useAuth();
  const current = useSyncExternalStore(subscribe, () => status, () => SERVER_STATUS);
  const id = authState.type === "authenticated" ? authState.user.id : null;
  const known = authState.type !== "loading";

  useEffect(() => {
    if (!known) return;
    if (id == null) {
      if (userId != null) {
        userId = null;
        lastSent = "";
        emit({ state: "off", lastBackupAt: null });
      }
      return;
    }
    if (userId === id) return;
    start();
    void restore(id);
  }, [id, known]);

  const backupNow = useCallback(() => upload(true), []);
  return { ...current, backupNow };
}