import { z } from "zod";
import superjson from "superjson";
import { dateSchema, } from "./quiz_GET.schema";
import type { PollResult } from "./poll_GET.schema";

export const schema = z.object({
  date: dateSchema,
  deviceId: z.string().uuid(),
  optionIndex: z.number().int().min(0).max(3),
});

export type InputType = z.infer<typeof schema>;

export type OutputType = PollResult;

export const postPollVote = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(body);
  const result = await fetch(`/_api/pollVote`, {
    method: "POST",
    body: superjson.stringify(validated),
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};