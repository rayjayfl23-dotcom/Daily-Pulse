import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  q: z.string().trim().min(2).max(80),
});

export type InputType = z.infer<typeof schema>;

export type GeoPlace = {
  id: string;
  label: string;
  lat: number;
  lon: number;
};

export type OutputType = { places: GeoPlace[] };

export const getGeocode = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({ q: validated.q.toLowerCase() });
  const result = await fetch(`/_api/geocode?${query.toString()}`, {
    method: "GET",
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};