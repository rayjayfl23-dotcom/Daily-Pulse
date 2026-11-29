import { useQuery } from "@tanstack/react-query";
import { getMarketMovers } from "../endpoints/marketMovers_GET.schema";

/** Today's biggest stock gainers and losers with AI explanations of why they moved. */
export function useMarketMovers() {
  return useQuery({
    queryKey: ["marketMovers"],
    queryFn: () => getMarketMovers(),
    staleTime: 15 * 60 * 1000,
    retry: 1,
    placeholderData: (previous) => previous,
  });
}