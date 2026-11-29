import { z } from "zod";
import superjson from "superjson";
import { categoryIds, type CategoryId } from "./news_GET.schema";

export const schema = z.object({
  category: z.enum(categoryIds),
});

export type InputType = z.infer<typeof schema>;

export type WatchVideo = {
  /** YouTube video id. */
  id: string;
  kind: "short" | "video";
  category: CategoryId;
  title: string;
  /** The publisher's YouTube channel name. */
  channel: string;
  channelId: string;
  publishedAt: string | null;
  views: number | null;
  thumbnailUrl: string;
  /** The video on YouTube: youtube.com/shorts/… for Shorts, watch?v=… for full videos. */
  url: string;
};

export type OutputType = {
  category: CategoryId;
  shorts: WatchVideo[];
  videos: WatchVideo[];
  sources: { name: string; ok: boolean }[];
  fetchedAt: string;
};

export const getVideos = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({ category: validated.category });
  const result = await fetch(`/_api/videos?${query.toString()}`, {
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
