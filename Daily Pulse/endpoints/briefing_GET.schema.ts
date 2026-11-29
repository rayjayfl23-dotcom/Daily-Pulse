import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({});

export type InputType = z.infer<typeof schema>;

export type BriefingItem = {
  text: string;
  section: string;
  source: string;
  link: string;
};

export type OutputType = {
  items: BriefingItem[];
  generatedAt: string;
  /** "The day in one line". Optional so older app builds keep working. */
  headline?: string;
};

export const getBriefing = async (init?: RequestInit): Promise<OutputType> => {
  const result = await fetch(`/_api/briefing`, {
    method: "GET",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string; code?: string }>(await result.text());
    throw Object.assign(new Error(errorObject.error), { code: errorObject.code });
  }
  return superjson.parse<OutputType>(await result.text());
};