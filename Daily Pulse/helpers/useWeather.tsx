import { useQuery } from "@tanstack/react-query";
import { getWeather } from "../endpoints/weather_GET.schema";

export function useWeather(lat: number, lon: number) {
  return useQuery({
    queryKey: ["weather", lat.toFixed(2), lon.toFixed(2)],
    queryFn: () => getWeather({ lat, lon }),
    staleTime: 10 * 60 * 1000,
    placeholderData: (previous) => previous,
  });
}