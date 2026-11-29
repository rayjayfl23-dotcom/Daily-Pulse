import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({});

export type InputType = z.infer<typeof schema>;

/** What a cloud backup holds: the device's own localStorage values, as they are stored there. */
export type BackupData = {
  progress?: unknown;
  saved?: unknown[];
  following?: string[];
  interests?: string[];
};

export type OutputType = { data: BackupData | null; updatedAt: string | null };

export const getBackup = async (init?: RequestInit): Promise<OutputType> => {
  const result = await fetch(`/_api/backup`, {
    method: "GET",
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};