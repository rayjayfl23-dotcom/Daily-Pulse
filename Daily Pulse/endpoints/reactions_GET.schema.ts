import { z } from "zod";
import superjson from "superjson";
import type { ReactionType } from "../helpers/schema";

export const reactionTypes = ["fire", "wow", "insightful", "sad", "angry"] as const satisfies readonly ReactionType[];

export const storyKeySchema = z.string().regex(/^[0-9a-z]{8,20}$/);

export const schema = z.object({
  keys: z.array(storyKeySchema).min(1).max(80),
});

export type InputType = z.infer<typeof schema>;

export type ReactionCounts = {
  key: string;
  fire: number;
  wow: number;
  insightful: number;
  sad: number;
  angry: number;
  total: number;
};

export type OutputType = {
  counts: ReactionCounts[];
};

export const getReactions = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({ keys: [...validated.keys].sort().join(",") });
  const result = await fetch(`/_api/reactions?${query.toString()}`, {
    method: "GET",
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