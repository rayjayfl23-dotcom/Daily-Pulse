import { z } from "zod";
import superjson from "superjson";
import { searchEngines, type SearchEngine } from "./searchLab_GET.schema";

export const schema = z.object({ engine: z.enum(searchEngines) });

export type InputType = z.infer<typeof schema>;

export type OutputType = { active: SearchEngine };

export const postSearchEngine = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(body);
  const result = await fetch(`/_api/searchEngine`, {
    method: "POST",
    body: superjson.stringify(validated),
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};