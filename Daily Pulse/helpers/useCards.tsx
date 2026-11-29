import { useQueries, useQuery } from "@tanstack/react-query";
import { getCards } from "../endpoints/cards_GET.schema";
import type { CategoryId } from "../endpoints/news_GET.schema";

/** AI story cards for one section (null = none); with `all`, every listed section in parallel. */
export function useCards(category: CategoryId | null) {
  return useQuery({
    queryKey: ["cards", category],
    queryFn: () => getCards({ category: category! }),
    enabled: category != null,
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });
}