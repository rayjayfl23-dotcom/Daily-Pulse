import tzlookup from "@photostructure/tz-lookup";
import type { OutputType, WeatherAttribution } from "../endpoints/weather_GET.schema";
import { appleDeveloperToken } from "./appleDeveloperToken";

type WkCurrent = {
  asOf: string;
  cloudCover?: number;
  conditionCode: string;
  daylight?: boolean;
  humidity: number;
  temperature: number;
  temperatureApparent: number;
  windSpeed: number;
};

type WkDay = {
  forecastStart: string;
  conditionCode: string;
  temperatureMax: number;
  temperatureMin: number;
  precipitationChance?: number;
};

const WEATHERKIT = "https://weatherkit.apple.com";

/** Apple's own attribution files, used if the attribution endpoint can't be reached. */
const DEFAULT_ATTRIBUTION: WeatherAttribution = {
  serviceName: "Apple Weather",
  logoLight: `${WEATHERKIT}/assets/branding/en/Apple_Weather_blk_en_2X_090122.png`,
  logoDark: `${WEATHERKIT}/assets/branding/en/Apple_Weather_wht_en_2X_090122.png`,
  legalUrl: `${WEATHERKIT}/legal-attribution.html`,
};

// Kept while the server instance stays warm; rebuilt when missing or expired.
let token: { value: string; expiresAt: number } | null = null;
let attribution: WeatherAttribution | null = null;

const toF = (c: number) => (c * 9) / 5 + 32;
const KMH_TO_MPH = 0.621371;

/**
 * Maps WeatherKit's condition codes onto the WMO codes the app's icons already use (helpers/weatherCodeInfo), so
 * the card and older app builds read Apple's data unchanged. Wind and temperature conditions fall back to cloud cover.
 */
function wmoCode(condition: string, cloudCover?: number): number {
  const c = condition.toLowerCase();
  if (/thunder|hurricane|tropical|tornado/.test(c)) return 95;
  if (/snow|flurr|blizzard|sleet|wintry|hail/.test(c)) return 71;
  if (c.includes("drizzle")) return 51;
  if (c.includes("shower")) return 80;
  if (c.includes("rain")) return 61;
  if (/fog|haze|smok|dust/.test(c)) return 45;
  if (c === "clear") return 0;
  if (c === "mostlyclear") return 1;
  if (c === "partlycloudy") return 2;
  if (c === "mostlycloudy" || c === "cloudy") return 3;
  if (cloudCover == null) return 1;
  return cloudCover < 0.2 ? 0 : cloudCover < 0.5 ? 1 : cloudCover < 0.8 ? 2 : 3;
}

const localDate = (iso: string, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(iso));

function localTime(iso: string, timeZone: string) {
  const time = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(
    new Date(iso),
  );
  return `${localDate(iso, timeZone)}T${time}`;
}

function developerToken(teamId: string, serviceId: string, keyId: string, privateKey: string): string {
  const now = Math.floor(Date.now() / 1000);
  if (token && token.expiresAt - 300 > now) return token.value;
  const expiresAt = now + 3600;
  token = {
    value: appleDeveloperToken({
      keyId,
      privateKey,
      header: { id: `${teamId}.${serviceId}` },
      claims: { iss: teamId, iat: now, exp: expiresAt, sub: serviceId },
    }),
    expiresAt,
  };
  return token.value;
}

async function loadAttribution(): Promise<WeatherAttribution> {
  if (attribution) return attribution;
  try {
    const response = await fetch(`${WEATHERKIT}/attribution/en`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return DEFAULT_ATTRIBUTION;
    const data = (await response.json()) as Record<string, string>;
    const abs = (path: string | undefined, fallback: string) => (path ? new URL(path, WEATHERKIT).toString() : fallback);
    attribution = {
      serviceName: data.serviceName || DEFAULT_ATTRIBUTION.serviceName,
      logoLight: abs(data["logoLight@2x"], DEFAULT_ATTRIBUTION.logoLight),
      logoDark: abs(data["logoDark@2x"], DEFAULT_ATTRIBUTION.logoDark),
      legalUrl: DEFAULT_ATTRIBUTION.legalUrl,
    };
    return attribution;
  } catch {
    return DEFAULT_ATTRIBUTION;
  }
}

/**
 * Server-side: current conditions and a 5-day forecast from Apple WeatherKit (included with the Apple Developer
 * membership, 500,000 calls a month), in °F and mph, shaped like the Open-Meteo answer it replaces. Returns null
 * when the Apple secrets aren't set. Apple requires its Weather mark and legal link wherever the data is shown.
 */
export async function fetchWeatherKit(lat: number, lon: number): Promise<OutputType | null> {
  // Read loosely: these exist only once the "Apple WeatherKit and Maps" credential is connected.
  const env = process.env as Record<string, string | undefined>;
  const teamId = env.APPLE_TEAM_ID?.trim();
  const serviceId = env.APPLE_WEATHERKIT_SERVICE_ID?.trim();
  const keyId = env.APPLE_KEY_ID?.trim();
  const privateKey = env.APPLE_PRIVATE_KEY;
  if (!teamId || !serviceId || !keyId || !privateKey) return null;

  const timezone = tzlookup(lat, lon);
  const params = new URLSearchParams({ dataSets: "currentWeather,forecastDaily", timezone });
  const [response, credit] = await Promise.all([
    fetch(`${WEATHERKIT}/api/v1/weather/en/${lat.toFixed(2)}/${lon.toFixed(2)}?${params.toString()}`, {
      headers: { Authorization: `Bearer ${developerToken(teamId, serviceId, keyId, privateKey)}` },
      signal: AbortSignal.timeout(8000),
    }),
    loadAttribution(),
  ]);
  if (!response.ok) {
    if (response.status === 401) token = null;
    throw new Error(`WeatherKit answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  }
  const data = (await response.json()) as { currentWeather?: WkCurrent; forecastDaily?: { days?: WkDay[] } };
  const now = data.currentWeather;
  const days = data.forecastDaily?.days ?? [];
  if (!now || days.length === 0) throw new Error("WeatherKit returned no current conditions or daily forecast");

  return {
    timezone,
    current: {
      temperature: Math.round(toF(now.temperature)),
      feelsLike: Math.round(toF(now.temperatureApparent)),
      humidity: Math.round(now.humidity * 100),
      windSpeed: Math.round(now.windSpeed * KMH_TO_MPH),
      weatherCode: wmoCode(now.conditionCode, now.cloudCover),
      isDay: now.daylight ?? true,
      time: localTime(now.asOf, timezone),
    },
    daily: days.slice(0, 5).map((d) => ({
      date: localDate(d.forecastStart, timezone),
      weatherCode: wmoCode(d.conditionCode),
      high: Math.round(toF(d.temperatureMax)),
      low: Math.round(toF(d.temperatureMin)),
      precipChance: d.precipitationChance != null ? Math.round(d.precipitationChance * 100) : null,
    })),
    source: "apple",
    attribution: credit,
  };
}