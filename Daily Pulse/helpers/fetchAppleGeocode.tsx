import type { GeoPlace } from "../endpoints/geocode_GET.schema";
import { appleDeveloperToken } from "./appleDeveloperToken";

type ApplePlace = {
  coordinate?: { latitude: number; longitude: number };
  name?: string;
  country?: string;
  countryCode?: string;
  structuredAddress?: { locality?: string; administrativeArea?: string; administrativeAreaCode?: string };
};

const MAPS = "https://maps-api.apple.com";

// Kept while the server instance stays warm; Apple's access tokens last 30 minutes.
let access: { value: string; expiresAt: number } | null = null;

async function accessToken(teamId: string, keyId: string, privateKey: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (access && access.expiresAt - 60 > now) return access.value;
  const authToken = appleDeveloperToken({
    keyId,
    privateKey,
    header: { typ: "JWT" },
    claims: { iss: teamId, iat: now, exp: now + 1800, scope: "server_api" },
  });
  const response = await fetch(`${MAPS}/v1/token`, {
    headers: { Authorization: `Bearer ${authToken}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Apple Maps token answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  const data = (await response.json()) as { accessToken: string; expiresInSeconds?: number };
  access = { value: data.accessToken, expiresAt: now + (data.expiresInSeconds ?? 1800) };
  return access.value;
}

/**
 * Server-side: city search through the Apple Maps Server API (included with the Apple Developer membership, 25,000
 * calls a day). Uses its own MapKit key when APPLE_MAPS_KEY_ID / APPLE_MAPS_PRIVATE_KEY are set, else the shared
 * Apple key. Returns null when the Apple secrets aren't set.
 */
export async function fetchAppleGeocode(q: string): Promise<GeoPlace[] | null> {
  // Read loosely: these exist only once the "Apple WeatherKit and Maps" credential is connected.
  const env = process.env as Record<string, string | undefined>;
  const teamId = env.APPLE_TEAM_ID?.trim();
  const keyId = (env.APPLE_MAPS_KEY_ID || env.APPLE_KEY_ID)?.trim();
  const privateKey = env.APPLE_MAPS_PRIVATE_KEY || env.APPLE_PRIVATE_KEY;
  if (!teamId || !keyId || !privateKey) return null;

  const params = new URLSearchParams({ q, lang: "en-US" });
  const response = await fetch(`${MAPS}/v1/geocode?${params.toString()}`, {
    headers: { Authorization: `Bearer ${await accessToken(teamId, keyId, privateKey)}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    if (response.status === 401) access = null;
    throw new Error(`Apple Maps geocode answered ${response.status}`);
  }
  const data = (await response.json()) as { results?: ApplePlace[] };

  const seen = new Set<string>();
  const places: GeoPlace[] = [];
  for (const p of data.results ?? []) {
    if (!p.coordinate) continue;
    const a = p.structuredAddress ?? {};
    const city = a.locality || p.name || "";
    const label =
      p.countryCode === "US"
        ? [city, a.administrativeAreaCode || a.administrativeArea].filter(Boolean).join(", ")
        : [city, a.administrativeArea, p.country].filter((part, i, all) => part && all.indexOf(part) === i).join(", ");
    if (!label || seen.has(label)) continue;
    seen.add(label);
    places.push({
      id: `${p.coordinate.latitude.toFixed(3)},${p.coordinate.longitude.toFixed(3)}`,
      label,
      lat: p.coordinate.latitude,
      lon: p.coordinate.longitude,
    });
    if (places.length >= 6) break;
  }
  return places;
}