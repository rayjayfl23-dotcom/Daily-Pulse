import { useCallback, useSyncExternalStore } from "react";
import type { Story } from "../endpoints/news_GET.schema";

type SavedStory = Story & { savedAt: string };

const KEY = "dailypulse.saved";
const MAX_SAVED = 100;
const EMPTY: SavedStory[] = [];
const listeners = new Set<() => void>();
let cache: SavedStory[] | null = null;

function isStory(x: unknown): x is SavedStory {
  const s = x as SavedStory;
  return !!s && typeof s.link === "string" && typeof s.title === "string" && typeof s.source === "string";
}

function read(): SavedStory[] {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    cache = Array.isArray(list) ? list.filter(isStory) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(list: SavedStory[]) {
  cache = list;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // storage unavailable: keep them for this visit only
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

/** Stories the reader saved for later, kept on the device and shared by every component that shows them. */
export function useSavedStories() {
  const saved = useSyncExternalStore(subscribe, read, () => EMPTY);

  const isSaved = useCallback((link: string) => saved.some((s) => s.link === link), [saved]);

  const toggle = useCallback((story: Story) => {
    const list = read();
    if (list.some((s) => s.link === story.link)) {
      write(list.filter((s) => s.link !== story.link));
    } else {
      write([{ ...story, savedAt: new Date().toISOString() }, ...list].slice(0, MAX_SAVED));
    }
  }, []);

  const clear = useCallback(() => write([]), []);

  return { saved, isSaved, toggle, clear };
}