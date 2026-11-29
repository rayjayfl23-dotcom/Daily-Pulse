import { useQuery } from "@tanstack/react-query";
import { getGeocode } from "../endpoints/geocode_GET.schema";

export function useGeocode(q: string) {
  const trimmed = q.trim();
  return useQuery({
    queryKey: ["geocode", trimmed.toLowerCase()],
    queryFn: () => getGeocode({ q: trimmed }),
    enabled: trimmed.length >= 2,
    staleTime: 24 * 60 * 60 * 1000,
  });
}