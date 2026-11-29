import { generateKeyPairSync } from "node:crypto";
import { fetchAppleGeocode } from "./fetchAppleGeocode";

const pem = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ type: "pkcs8", format: "pem" }).toString();

describe("fetchAppleGeocode", () => {
  afterEach(() => {
    delete process.env.APPLE_TEAM_ID;
    delete process.env.APPLE_KEY_ID;
    delete process.env.APPLE_PRIVATE_KEY;
  });

  it("returns null when the Apple secrets aren't set", async () => {
    expect(await fetchAppleGeocode("miami")).toBeNull();
  });

  it("trades the signed token for an access token and labels US and foreign cities", async () => {
    process.env.APPLE_TEAM_ID = "TEAM123456";
    process.env.APPLE_KEY_ID = "KEY1234567";
    process.env.APPLE_PRIVATE_KEY = pem;
    const urls: string[] = [];
    spyOn(globalThis, "fetch").and.callFake(async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      if (url.endsWith("/v1/token")) return new Response(JSON.stringify({ accessToken: "access-1", expiresInSeconds: 1800 }));
      return new Response(
        JSON.stringify({
          results: [
            { coordinate: { latitude: 25.77, longitude: -80.19 }, name: "Miami", countryCode: "US", structuredAddress: { locality: "Miami", administrativeAreaCode: "FL" } },
            { coordinate: { latitude: 25.77, longitude: -80.19 }, name: "Miami", countryCode: "US", structuredAddress: { locality: "Miami", administrativeAreaCode: "FL" } },
            { coordinate: { latitude: 41.38, longitude: 2.17 }, name: "Barcelona", country: "Spain", countryCode: "ES", structuredAddress: { locality: "Barcelona", administrativeArea: "Catalonia" } },
          ],
        }),
      );
    });

    const places = await fetchAppleGeocode("miami");
    expect(urls[0]).toBe("https://maps-api.apple.com/v1/token");
    expect(urls[1]).toContain("/v1/geocode?q=miami");
    expect(places?.map((p) => p.label)).toEqual(["Miami, FL", "Barcelona, Catalonia, Spain"]);
  });
});