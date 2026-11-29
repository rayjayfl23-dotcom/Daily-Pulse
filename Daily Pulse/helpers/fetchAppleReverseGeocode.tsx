import { appleDeveloperToken } from "./appleDeveloperToken";

type ApplePlace = {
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
  if (!response.ok) throw new Error(`Apple Maps token answered ${response.status}`);
  const data = (await response.json()) as { accessToken: string; expiresInSeconds?: number };
  access = { value: data.accessToken, expiresAt: now + (data.expiresInSeconds ?? 1800) };
  return access.value;
}

/**
 * Server-side: the city at a point ("Delray Beach, FL") through Apple Maps reverse geocoding, with the same keys as
 * fetchAppleGeocode. Null when Apple finds no place or the Apple secrets aren't set.
 */
export async function fetchAppleReverseGeocode(lat: number, lon: number): Promise<string | null> {
  const env = process.env as Record<string, string | undefined>;
  const teamId = env.APPLE_TEAM_ID?.trim();
  const keyId = (env.APPLE_MAPS_KEY_ID || env.APPLE_KEY_ID)?.trim();
  const privateKey = env.APPLE_MAPS_PRIVATE_KEY || env.APPLE_PRIVATE_KEY;
  if (!teamId || !keyId || !privateKey) return null;

  const params = new URLSearchParams({ loc: `${lat},${lon}`, lang: "en-US" });
  const response = await fetch(`${MAPS}/v1/reverseGeocode?${params.toString()}`, {
    headers: { Authorization: `Bearer ${await accessToken(teamId, keyId, privateKey)}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    if (response.status === 401) access = null;
    throw new Error(`Apple Maps reverse geocode answered ${response.status}`);
  }
  const p = ((await response.json()) as { results?: ApplePlace[] }).results?.[0];
  if (!p) return null;
  const a = p.structuredAddress ?? {};
  const city = a.locality || p.name || "";
  const label =
    p.countryCode === "US"
      ? [city, a.administrativeAreaCode || a.administrativeArea].filter(Boolean).join(", ")
      : [city, a.administrativeArea, p.country].filter((part, i, all) => part && all.indexOf(part) === i).join(", ");
  return label || null;
}