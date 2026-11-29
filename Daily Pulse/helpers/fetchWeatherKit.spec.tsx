import { generateKeyPairSync } from "node:crypto";
import { fetchWeatherKit } from "./fetchWeatherKit";

const pem = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ type: "pkcs8", format: "pem" }).toString();

const weatherBody = {
  currentWeather: {
    asOf: "2026-11-27T20:00:00Z",
    cloudCover: 0.3,
    conditionCode: "PartlyCloudy",
    daylight: true,
    humidity: 0.72,
    temperature: 21.1,
    temperatureApparent: 22,
    windSpeed: 8,
  },
  forecastDaily: {
    days: ["Rain", "Thunderstorms", "Clear", "Snow", "Breezy", "Cloudy"].map((conditionCode, i) => ({
      forecastStart: `2026-11-${27 + i}T05:00:00Z`,
      conditionCode,
      temperatureMax: 25,
      temperatureMin: 15,
      precipitationChance: 0.2,
    })),
  },
};

describe("fetchWeatherKit", () => {
  let calls: { url: string; auth: string }[];

  beforeEach(() => {
    calls = [];
    spyOn(globalThis, "fetch").and.callFake(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, auth: String((init?.headers as Record<string, string> | undefined)?.Authorization ?? "") });
      if (url.includes("/attribution/")) {
        return new Response(JSON.stringify({ serviceName: "Apple Weather", "logoLight@2x": "/a/blk.png", "logoDark@2x": "/a/wht.png" }));
      }
      return new Response(JSON.stringify(weatherBody));
    });
  });

  afterEach(() => {
    delete process.env.APPLE_TEAM_ID;
    delete process.env.APPLE_WEATHERKIT_SERVICE_ID;
    delete process.env.APPLE_KEY_ID;
    delete process.env.APPLE_PRIVATE_KEY;
  });

  it("returns null when the Apple secrets aren't set", async () => {
    expect(await fetchWeatherKit(26.46, -80.07)).toBeNull();
    expect(calls.length).toBe(0);
  });

  it("converts WeatherKit's metric answer into the app's weather shape", async () => {
    process.env.APPLE_TEAM_ID = "TEAM123456";
    process.env.APPLE_WEATHERKIT_SERVICE_ID = "app.dailypulse.weather";
    process.env.APPLE_KEY_ID = "KEY1234567";
    process.env.APPLE_PRIVATE_KEY = pem.replace(/\n/g, "\\n");

    const result = await fetchWeatherKit(26.46, -80.07);
    expect(result).not.toBeNull();
    if (!result) return;

    const weatherCall = calls.find((c) => c.url.includes("/api/v1/weather/"));
    expect(weatherCall?.url).toContain("timezone=America%2FNew_York");
    const header = JSON.parse(Buffer.from((weatherCall?.auth ?? "").replace("Bearer ", "").split(".")[0], "base64url").toString());
    expect(header).toEqual({ alg: "ES256", kid: "KEY1234567", id: "TEAM123456.app.dailypulse.weather" });

    expect(result.timezone).toBe("America/New_York");
    expect(result.current).toEqual({
      temperature: 70,
      feelsLike: 72,
      humidity: 72,
      windSpeed: 5,
      weatherCode: 2,
      isDay: true,
      time: "2026-11-27T15:00",
    });
    expect(result.daily.length).toBe(5);
    expect(result.daily[0]).toEqual({ date: "2026-11-27", weatherCode: 61, high: 77, low: 59, precipChance: 20 });
    expect(result.daily.map((d) => d.weatherCode)).toEqual([61, 95, 0, 71, 1]);
    expect(result.source).toBe("apple");
    expect(result.attribution?.logoDark).toBe("https://weatherkit.apple.com/a/wht.png");
    expect(result.attribution?.legalUrl).toBe("https://weatherkit.apple.com/legal-attribution.html");
  });
});