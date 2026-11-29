import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  url: z.string().url().max(2000),
  title: z.string().trim().min(3).max(300),
  source: z.string().trim().max(120).default(""),
  snippet: z.string().trim().max(600).default(""),
});

export type InputType = z.input<typeof schema>;

export type OutputType = {
  gist: string;
  whyItMatters: string;
  keyPoints: string[];
  /** "article" when the AI read the publisher's page, "summary" when only the headline and snippet were available. */
  basedOn: "article" | "summary";
  generatedAt: string;
};

export const getExplain = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({
    url: validated.url,
    title: validated.title,
    source: validated.source,
    snippet: validated.snippet,
  });
  const result = await fetch(`/_api/explain?${query.toString()}`, {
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