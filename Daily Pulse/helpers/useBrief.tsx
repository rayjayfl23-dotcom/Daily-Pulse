import { useQuery } from "@tanstack/react-query";
import { getBrief } from "../endpoints/brief_GET.schema";

export type BriefTarget = { url: string; title: string; source: string; snippet: string };

/** The Pulse Brief for one story (cached by the CDN, so each story is written once). */
export function useBrief(target: BriefTarget | null) {
  return useQuery({
    queryKey: ["brief", target?.url ?? ""],
    queryFn: () =>
      getBrief({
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
