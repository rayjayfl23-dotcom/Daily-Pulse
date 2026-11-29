import { useQuery } from "@tanstack/react-query";
import { getMarkets } from "../endpoints/markets_GET.schema";

/** Index quotes, Fed rates, Treasury yield and housing data for the Markets section. */
export function useMarkets() {
  return useQuery({
    queryKey: ["markets"],
    queryFn: () => getMarkets(),
    staleTime: 5 * 60 * 1000,
    retry: 1,
    placeholderData: (previous) => previous,
  });
}