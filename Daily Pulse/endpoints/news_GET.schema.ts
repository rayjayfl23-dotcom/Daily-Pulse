import { z } from "zod";
import superjson from "superjson";

export const categoryIds = [
  "top",
  "ai",
  "tech",
  "sports",
  "economy",
  "markets",
  "politics",
  "travel",
  "food",
] as const;

export type CategoryId = (typeof categoryIds)[number];

export const schema = z.object({
  category: z.enum(categoryIds),
});

export type InputType = z.infer<typeof schema>;

export type Story = {
  id: string;
  title: string;
  link: string;
  source: string;
  publishedAt: string | null;
  snippet: string;
  imageUrl: string | null;
};

export type SourceStatus = {
  name: string;
  ok: boolean;
};

export type OutputType = {
  category: CategoryId;
  stories: Story[];
  sources: SourceStatus[];
  fetchedAt: string;
};

export const getNews = async (
  params: InputType,
  init?: RequestInit,
): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({ category: validated.category });
  const result = await fetch(`/_api/news?${query.toString()}`, {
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