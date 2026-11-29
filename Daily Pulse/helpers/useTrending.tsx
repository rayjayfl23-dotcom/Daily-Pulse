import { useQuery } from "@tanstack/react-query";
import { getTrending, TrendingCategoryId } from "../endpoints/trending_GET.schema";

export function useTrending(category: TrendingCategoryId) {
  return useQuery({
    queryKey: ["trending", category],
    queryFn: () => getTrending({ category }),
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });
}