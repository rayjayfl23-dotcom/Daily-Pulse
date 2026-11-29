import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getReactions, OutputType as ReactionsOutput, ReactionCounts } from "../endpoints/reactions_GET.schema";
import { postReact } from "../endpoints/react_POST.schema";
import { deviceId } from "./deviceId";
import type { ReactionType } from "./schema";

const MINE_KEY = "dailypulse.reactions";
const MAX_MINE = 500;
const EMPTY_MINE: Record<string, ReactionType> = {};
const listeners = new Set<() => void>();
let mineCache: Record<string, ReactionType> | null = null;

function readMine(): Record<string, ReactionType> {
  if (mineCache) return mineCache;
  try {
    const raw = window.localStorage.getItem(MINE_KEY);
    mineCache = raw ? (JSON.parse(raw) as Record<string, ReactionType>) : {};
  } catch {
    mineCache = {};
  }
  return mineCache;
}

function setMine(key: string, reaction: ReactionType | null) {
  const next = { ...readMine() };
  if (reaction) next[key] = reaction;
  else delete next[key];
  const keys = Object.keys(next);
  if (keys.length > MAX_MINE) for (const k of keys.slice(0, keys.length - MAX_MINE)) delete next[k];
  mineCache = next;
  try {
    window.localStorage.setItem(MINE_KEY, JSON.stringify(next));
  } catch {
    // storage unavailable
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

const ZERO = (key: string): ReactionCounts => ({ key, fire: 0, wow: 0, insightful: 0, sad: 0, angry: 0, total: 0 });

/**
 * Community reaction counts for a set of stories plus this device's own reactions.
 * react(key, type) toggles: the same type again removes it.
 */
export function useReactions(keys: string[]) {
  const queryClient = useQueryClient();
  const joined = [...new Set(keys)].slice(0, 80).sort().join(",");
  const sorted = useMemo(() => (joined ? joined.split(",") : []), [joined]);
  const mine = useSyncExternalStore(subscribe, readMine, () => EMPTY_MINE);

  const query = useQuery({
    queryKey: ["reactions", joined],
    queryFn: () => getReactions({ keys: sorted }),
    enabled: sorted.length > 0,
    staleTime: 30 * 1000,
    placeholderData: (previous) => previous,
    retry: 1,
  });

  const mutation = useMutation({
    mutationFn: postReact,
    onSuccess: (data) => {
      // The server's fresh counts for this story replace the cached ones everywhere they appear.
      queryClient.setQueriesData<ReactionsOutput>({ queryKey: ["reactions"] }, (old) =>
        old ? { counts: old.counts.map((c) => (c.key === data.counts.key ? data.counts : c)) } : old,
      );
    },
  });
  const { mutate } = mutation;

  const react = useCallback(
    (key: string, type: ReactionType) => {
      const current = readMine()[key] ?? null;
      const next = current === type ? null : type;
      setMine(key, next);
      mutate({ key, deviceId: deviceId(), reaction: next });
      return next;
    },
    [mutate],
  );

  const countsFor = useCallback(
    (key: string): ReactionCounts => query.data?.counts.find((c) => c.key === key) ?? ZERO(key),
    [query.data],
  );

  return { countsFor, mine, react };
}