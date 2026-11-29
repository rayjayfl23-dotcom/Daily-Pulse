import { z } from "zod";
import superjson from "superjson";
import { categoryIds, type CategoryId } from "./news_GET.schema";

export const schema = z.object({
  /** helpers/storyKey of the story's link. */
  k: z.string().regex(/^[0-9a-z]{14}$/),
  /** The section feed the story came from. */
  s: z.enum(categoryIds),
});

export type InputType = z.infer<typeof schema>;

export type SharedStory = {
  key: string;
  category: CategoryId;
  sectionLabel: string;
  title: string;
  link: string;
  source: string;
  snippet: string;
  imageUrl: string | null;
  publishedAt: string | null;
};

export type OutputType = { story: SharedStory | null };

export const getSharedStory = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({ k: validated.k, s: validated.s });
  const result = await fetch(`/_api/sharedStory?${query.toString()}`, {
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