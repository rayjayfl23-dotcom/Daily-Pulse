import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  deviceId: z.string().uuid(),
  /** The whole object subscribeToPush() returned (web { endpoint, keys } or native { fcmToken | apnsToken, platform }). */
  subscription: z.record(z.string(), z.unknown()),
  /** The identity this device used before, when its subscription rotated: the server drops it. */
  previousIdentity: z.string().max(4000).nullable().optional(),
  timezone: z.string().max(64).optional(),
  morning: z.boolean().optional(),
  streakAlerts: z.boolean().optional(),
  streak: z.number().int().min(0).max(100000).optional(),
  lastActiveDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export type InputType = z.infer<typeof schema>;

export type OutputType = { ok: true };

export const postPushSubscribe = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(body);
  const result = await fetch(`/_api/pushSubscribe`, {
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