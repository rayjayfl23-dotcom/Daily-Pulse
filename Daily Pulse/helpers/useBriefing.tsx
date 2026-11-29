import { useQuery } from "@tanstack/react-query";
import { getBriefing } from "../endpoints/briefing_GET.schema";

export function useBriefing() {
  return useQuery({
    queryKey: ["briefing"],
    queryFn: () => getBriefing(),
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });
}