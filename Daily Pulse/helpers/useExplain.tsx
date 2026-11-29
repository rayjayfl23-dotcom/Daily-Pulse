import { useQuery } from "@tanstack/react-query";
import { getExplain } from "../endpoints/explain_GET.schema";

export type ExplainTarget = { url: string; title: string; source: string; snippet: string };

export function useExplain(target: ExplainTarget | null) {
  return useQuery({
    queryKey: ["explain", target?.url ?? ""],
    queryFn: () =>
      getExplain({
        url: target!.url,
        title: target!.title.slice(0, 300),
        source: target!.source.slice(0, 120),
        snippet: target!.snippet.slice(0, 600),
      }),
    enabled: target != null,
    staleTime: 6 * 60 * 60 * 1000,
    retry: 1,
  });
}