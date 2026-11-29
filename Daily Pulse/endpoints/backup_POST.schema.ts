import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  data: z.object({
    progress: z.unknown().optional(),
    saved: z.array(z.unknown()).max(200).optional(),
    following: z.array(z.string().max(40)).max(20).optional(),
    interests: z.array(z.string().max(80)).max(12).optional(),
  }),
});

export type InputType = z.infer<typeof schema>;

export type OutputType = { updatedAt: string };

export const postBackup = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(body);
  const result = await fetch(`/_api/backup`, {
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