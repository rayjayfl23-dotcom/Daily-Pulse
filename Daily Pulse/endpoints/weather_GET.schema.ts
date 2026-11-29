import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

export type InputType = z.infer<typeof schema>;

export type DailyForecast = {
  date: string;
  weatherCode: number;
  high: number;
  low: number;
  precipChance: number | null;
};

export type OutputType = {
  current: {
    temperature: number;
    feelsLike: number;
    humidity: number;
    windSpeed: number;
    weatherCode: number;
    isDay: boolean;
    time: string;
  };
  daily: DailyForecast[];
  timezone: string;
  /** Which service answered. Older cached answers have none. */
  source?: "apple" | "open-meteo";
  /** Apple's required Weather mark and legal link, when the data is from WeatherKit. */
  attribution?: WeatherAttribution | null;
};

export type WeatherAttribution = {
  serviceName: string;
  /** Black mark for light backgrounds. */
  logoLight: string;
  /** White mark for dark backgrounds. */
  logoDark: string;
  legalUrl: string;
};

export const getWeather = async (
  params: InputType,
  init?: RequestInit,
): Promise<OutputType> => {
  const validated = schema.parse(params);
  // Rounded to 2 decimals (~1 km) so nearby visitors share one cached answer.
  const query = new URLSearchParams({
    lat: validated.lat.toFixed(2),
    lon: validated.lon.toFixed(2),
    // Tells the server this client shows Apple's Weather mark and legal link, so it may get WeatherKit data.
    v: "2",
  });
  const result = await fetch(`/_api/weather?${query.toString()}`, {
    method: "GET",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};