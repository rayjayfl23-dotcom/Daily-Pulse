import { useQuery } from "@tanstack/react-query";
import { getSearchNews, normalizeSearchQuery, SearchRange } from "../endpoints/search_GET.schema";

export function useNewsSearch(q: string, range: SearchRange) {
  const normalized = normalizeSearchQuery(q);
  return useQuery({
    queryKey: ["search", normalized, range],
    queryFn: () => getSearchNews({ q: normalized, range }),
    enabled: normalized.length >= 2,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
}