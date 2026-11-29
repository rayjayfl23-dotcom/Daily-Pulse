import { z } from "zod";
import superjson from "superjson";
import type { SearchResult } from "./search_GET.schema";

export const schema = z
  .object({
    place: z.string().trim().min(2).max(80).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lon: z.coerce.number().min(-180).max(180).optional(),
  })
  .refine((v) => v.place != null || (v.lat != null && v.lon != null), { message: "Give a place or coordinates." });

export type InputType = z.input<typeof schema>;

export type OutputType = {
  /** The place searched ("Delray Beach, FL"); null when coordinates couldn't be named. */
  place: string | null;
  results: SearchResult[];
  fetchedAt: string;
};

export const getLocalNews = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams();
  if (validated.place) query.set("place", validated.place);
  else {
    query.set("lat", Number(validated.lat).toFixed(2));
    query.set("lon", Number(validated.lon).toFixed(2));
  }
  const result = await fetch(`/_api/localNews?${query.toString()}`, {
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