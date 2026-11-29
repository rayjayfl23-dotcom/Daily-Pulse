import { z } from "zod";
import superjson from "superjson";
import { reactionTypes, storyKeySchema, ReactionCounts } from "./reactions_GET.schema";

export const schema = z.object({
  key: storyKeySchema,
  deviceId: z.string().uuid(),
  /** null removes this device's reaction. */
  reaction: z.enum(reactionTypes).nullable(),
});

export type InputType = z.infer<typeof schema>;

export type OutputType = {
  counts: ReactionCounts;
};

export const postReact = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(body);
  const result = await fetch(`/_api/react`, {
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