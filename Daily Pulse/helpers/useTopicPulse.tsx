import { useQuery } from "@tanstack/react-query";
import { getTopic } from "../endpoints/topic_GET.schema";

/** A followed topic's stories from this week plus a short AI summary. */
export function useTopicPulse(topic: string) {
  const normalized = topic.trim().replace(/\s+/g, " ").toLowerCase();
  return useQuery({
    queryKey: ["topic", normalized],
    queryFn: () => getTopic({ q: normalized }),
    enabled: normalized.length >= 2,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
}