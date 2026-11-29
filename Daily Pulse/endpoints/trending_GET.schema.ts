import { z } from "zod";
import superjson from "superjson";

export const trendingCategoryIds = ["travel", "food"] as const;

export type TrendingCategoryId = (typeof trendingCategoryIds)[number];

export const schema = z.object({
  category: z.enum(trendingCategoryIds),
});

export type InputType = z.infer<typeof schema>;

export type TrendingItem = {
  id: string;
  title: string;
  url: string;
  publisher: string;
  publishedAt: string | null;
};

export type OutputType = {
  category: TrendingCategoryId;
  items: TrendingItem[];
  fetchedAt: string;
};

export const getTrending = async (
  params: InputType,
  init?: RequestInit,
): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({ category: validated.category });
  const result = await fetch(`/_api/trending?${query.toString()}`, {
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