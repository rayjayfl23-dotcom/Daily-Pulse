import { z } from "zod";
import superjson from "superjson";
import { categoryIds, CategoryId } from "./news_GET.schema";

export const schema = z.object({
  category: z.enum(categoryIds),
});

export type InputType = z.infer<typeof schema>;

export type StoryCard = {
  key: string;
  category: CategoryId;
  title: string;
  link: string;
  source: string;
  publishedAt: string | null;
  snippet: string;
  imageUrl: string | null;
  /** AI one-liner shown big on the card. */
  hook: string;
  /** AI two-point TL;DR. */
  tldr: string[];
  emoji: string;
  /** Original AI art for this story, when story art is switched on and ready. Shown in place of the photo. */
  artUrl?: string | null;
};

export type OutputType = {
  category: CategoryId;
  cards: StoryCard[];
  generatedAt: string;
};

export const getCards = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({ category: validated.category });
  const result = await fetch(`/_api/cards?${query.toString()}`, {
    method: "GET",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string; code?: string }>(await result.text());
    throw Object.assign(new Error(errorObject.error), { code: errorObject.code });
  }
  return superjson.parse<OutputType>(await result.text());
};