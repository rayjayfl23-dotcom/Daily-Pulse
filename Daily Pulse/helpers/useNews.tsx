import { useQuery } from "@tanstack/react-query";
import { getNews, CategoryId } from "../endpoints/news_GET.schema";

export function useNews(category: CategoryId) {
  return useQuery({
    queryKey: ["news", category],
    queryFn: () => getNews({ category }),
    staleTime: 5 * 60 * 1000,
  });
}