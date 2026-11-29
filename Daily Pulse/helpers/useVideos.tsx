import { useQueries } from "@tanstack/react-query";
import { getVideos, type WatchVideo } from "../endpoints/videos_GET.schema";
import type { CategoryId } from "../endpoints/news_GET.schema";

function interleave(lists: WatchVideo[][]): WatchVideo[] {
  const out: WatchVideo[] = [];
  const seen = new Set<string>();
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) {
      const v = list[i];
      if (v && !seen.has(v.id)) {
        seen.add(v.id);
        out.push(v);
      }
    }
  }
  return out;
}

/** Publisher Shorts and full-length videos for one or more sections, mixed round-robin across sections. */
export function useVideos(categories: CategoryId[]) {
  const results = useQueries({
    queries: categories.map((category) => ({
      queryKey: ["videos", category],
      queryFn: () => getVideos({ category }),
      staleTime: 10 * 60 * 1000,
      retry: 1,
    })),
  });

  return {
    shorts: interleave(results.map((r) => r.data?.shorts ?? [])),
    videos: interleave(results.map((r) => r.data?.videos ?? [])),
    isLoading: results.every((r) => !r.data) && results.some((r) => r.isFetching),
    allFailed: results.length > 0 && results.every((r) => r.error && !r.data),
    loaded: results.filter((r) => r.data).length,
    total: results.length,
    refetch: () => results.forEach((r) => void r.refetch()),
  };
}
