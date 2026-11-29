import { useQuery } from "@tanstack/react-query";
import { getDigest } from "../endpoints/digest_GET.schema";
import type { CategoryId } from "../endpoints/news_GET.schema";

export function useDigest(category: CategoryId) {
  return useQuery({
    queryKey: ["digest", category],
    queryFn: () => getDigest({ category }),
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });
}