import superjson from "superjson";
import { schema, OutputType } from "./geocode_GET.schema";
import { fetchAppleGeocode } from "../helpers/fetchAppleGeocode";

/** City search through the Apple Maps Server API only (the non-commercial Open-Meteo geocoder was removed). */
export async function handle(request: Request) {
  let q: string;
  try {
    q = schema.parse({ q: new URL(request.url).searchParams.get("q") ?? "" }).q;
  } catch {
    return new Response(superjson.stringify({ error: "Type at least 2 letters of a city name." }), { status: 400 });
  }

  try {
    const places = await fetchAppleGeocode(q);
    if (!places) throw new Error("Apple Maps credentials are not set");
    const output: OutputType = { places };
    return new Response(superjson.stringify(output), {
      headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=86400, s-maxage=86400" },
    });
  } catch (error) {
    console.error("Geocode failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "City search is unavailable right now." }), { status: 502 });
  }
}
