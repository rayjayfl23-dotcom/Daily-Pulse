import { z } from "zod";
import superjson from "superjson";
import { dateSchema } from "./quiz_GET.schema";

export const schema = z.object({
  date: dateSchema,
  deviceId: z.string().uuid(),
});

export type InputType = z.infer<typeof schema>;

export type PollResult = {
  date: string;
  question: string;
  options: string[];
  context: string;
  source: string;
  link: string;
  counts: number[];
  total: number;
  /** This device's vote, or null if it hasn't voted. */
  myVote: number | null;
};

export type OutputType = PollResult;

export const getPoll = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({ date: validated.date, deviceId: validated.deviceId });
  const result = await fetch(`/_api/poll?${query.toString()}`, {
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