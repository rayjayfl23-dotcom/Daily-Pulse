import { useCallback, useSyncExternalStore } from "react";
import { categoryIds, type CategoryId } from "../endpoints/news_GET.schema";

const KEY = "dailypulse.following";
const EMPTY: CategoryId[] = [];
const listeners = new Set<() => void>();
let cache: CategoryId[] | null = null;

function read(): CategoryId[] {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    cache = Array.isArray(list)
      ? (list.filter((x) => (categoryIds as readonly string[]).includes(x as string)) as CategoryId[])
      : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(list: CategoryId[]) {
  cache = list;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // storage unavailable: keep it for this visit only
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// A cloud restore (helpers/useCloudBackup) rewrote this device's copy: re-read it.
if (typeof window !== "undefined") {
  window.addEventListener("dailypulse:restored", () => {
    cache = null;
    listeners.forEach((l) => l());
  });
}

/** Sections the reader follows, kept on this device. toggle() returns true when the section is now followed. */
export function useFollowedSections() {
  const followed = useSyncExternalStore(subscribe, read, () => EMPTY);
  const isFollowing = useCallback((c: CategoryId) => followed.includes(c), [followed]);
  const toggle = useCallback((c: CategoryId) => {
    const list = read();
    const on = !list.includes(c);
    write(on ? [...list, c] : list.filter((x) => x !== c));
    return on;
  }, []);
  return { followed, isFollowing, toggle };
}