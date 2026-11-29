import { z } from "zod";
import superjson from "superjson";
import { dateSchema } from "./quiz_GET.schema";

export const schema = z.object({
  date: dateSchema,
  deviceId: z.string().uuid(),
  score: z.number().int().min(0).max(10),
  total: z.number().int().min(1).max(10),
});

export type InputType = z.infer<typeof schema>;

export type OutputType = {
  /** The score that counts: this device's first finished attempt today. */
  score: number;
  total: number;
  players: number;
  /** Share of other players this score beat, 0-100; null while this is the only player. */
  percentile: number | null;
  averageScore: number;
};

export const postQuizScore = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(body);
  const result = await fetch(`/_api/quizScore`, {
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