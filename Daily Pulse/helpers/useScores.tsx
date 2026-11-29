import { useQuery } from "@tanstack/react-query";
import { getScores } from "../endpoints/scores_GET.schema";

/** Today's scores; refreshes every minute while a game is live, every 5 minutes otherwise. */
export function useScores() {
  return useQuery({
    queryKey: ["scores"],
    queryFn: () => getScores(),
    staleTime: 30 * 1000,
    // floot-polling-ok: the scores come from a third-party API that cannot push to the app; the endpoint is CDN-cached for 60 s.
    refetchInterval: (query) => (query.state.data?.games.some((g) => g.state === "live") ? 60 * 1000 : 5 * 60 * 1000),
    retry: 1,
  });
}