import { useQueries } from "@tanstack/react-query";
import { getCards, StoryCard } from "../endpoints/cards_GET.schema";
import type { CategoryId } from "../endpoints/news_GET.schema";

/** AI story cards for several sections, interleaved round-robin so the swipe feed mixes topics. */
export function useAllCards(categories: CategoryId[]) {
  const results = useQueries({
    queries: categories.map((category) => ({
      queryKey: ["cards", category],
      queryFn: () => getCards({ category }),
      staleTime: 15 * 60 * 1000,
      retry: 1,
    })),
  });

  const lists = results.map((r) => r.data?.cards ?? []);
  const cards: StoryCard[] = [];
  const seen = new Set<string>();
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) {
      const c = list[i];
      if (c && !seen.has(c.key)) {
        seen.add(c.key);
        cards.push(c);
      }
    }
  }

  return {
    cards,
    isLoading: results.every((r) => !r.data) && results.some((r) => r.isFetching),
    allFailed: results.length > 0 && results.every((r) => r.error && !r.data),
    loaded: results.filter((r) => r.data).length,
    total: results.length,
  };
}