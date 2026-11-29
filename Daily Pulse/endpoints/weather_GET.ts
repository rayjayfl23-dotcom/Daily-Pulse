import superjson from "superjson";
import { schema, OutputType } from "./weather_GET.schema";
import { fetchWeatherKit } from "../helpers/fetchWeatherKit";

type OpenMeteoResponse = {
  timezone: string;
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    weather_code: number;
    wind_speed_10m: number;
    is_day: number;
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max?: (number | null)[];
  };
};

/**
 * Open-Meteo's free API is for non-commercial use only. It now serves ONLY iPhone builds made before the Apple
 * Weather mark was added (they call without v=2 and can't show the credit Apple requires). Delete it, and the
 * legacy branch below, once those builds are gone and before the paid tier launches.
 */
async function fetchOpenMeteo(lat: number, lon: number): Promise<OutputType> {
  const params = new URLSearchParams({
      latitude: lat.toFixed(2),
      longitude: lon.toFixed(2),
      current:
        "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
      temperature_unit: "fahrenheit",
      wind_speed_unit: "mph",
      timezone: "auto",
      forecast_days: "5",
    });

    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Weather service answered ${response.status}`);
    const data = (await response.json()) as OpenMeteoResponse;

    return {
      timezone: data.timezone,
      current: {
        temperature: Math.round(data.current.temperature_2m),
        feelsLike: Math.round(data.current.apparent_temperature),
        humidity: Math.round(data.current.relative_humidity_2m),
        windSpeed: Math.round(data.current.wind_speed_10m),
        weatherCode: data.current.weather_code,
        isDay: data.current.is_day === 1,
        time: data.current.time,
      },
      daily: data.daily.time.map((date, i) => ({
        date,
        weatherCode: data.daily.weather_code[i],
        high: Math.round(data.daily.temperature_2m_max[i]),
        low: Math.round(data.daily.temperature_2m_min[i]),
        precipChance: data.daily.precipitation_probability_max?.[i] ?? null,
      })),
      source: "open-meteo",
      attribution: null,
    };
}

export async function handle(request: Request) {
  let input: { lat: number; lon: number };
  let showsAppleMark = false;
  try {
    const url = new URL(request.url);
    showsAppleMark = url.searchParams.get("v") === "2";
    input = schema.parse({
      lat: url.searchParams.get("lat"),
      lon: url.searchParams.get("lon"),
    });
  } catch (error) {
    return new Response(
      superjson.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 400 },
    );
  }

  try {
    let result: OutputType | null;
    if (showsAppleMark) {
      // Current app: Apple WeatherKit only, no non-commercial backup.
      result = await fetchWeatherKit(input.lat, input.lon);
      if (!result) throw new Error("Apple WeatherKit credentials are not set");
    } else {
      // Older iPhone builds that can't display Apple's required Weather mark.
      result = await fetchOpenMeteo(input.lat, input.lon);
    }

    return new Response(superjson.stringify(result), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=300, s-maxage=900",
      },
    });
  } catch (error) {
    console.error("Weather failed", error instanceof Error ? error.message : error);
    return new Response(
      superjson.stringify({ error: "Weather is unavailable right now." }),
      { status: 502 },
    );
  }
}