import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  question: z
    .string()
    .trim()
    .min(3, { error: "Ask a slightly longer question." })
    .max(300, { error: "Keep your question under 300 characters." }),
});

export type InputType = z.infer<typeof schema>;

export type AskSource = {
  /** The [n] marker used in the answer. */
  n: number;
  title: string;
  source: string;
  url: string;
};

export type OutputType = {
  question: string;
  /** Plain text with [n] citation markers that point into `sources`. */
  answer: string;
  sources: AskSource[];
  followUps: string[];
  usedWebSearch: boolean;
  generatedAt: string;
};

export const postAsk = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(body);
  const result = await fetch(`/_api/ask`, {
    method: "POST",
    body: superjson.stringify(validated),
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