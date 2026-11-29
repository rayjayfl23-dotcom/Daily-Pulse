import { z } from "zod";
import superjson from "superjson";
import { categoryIds, CategoryId } from "./news_GET.schema";

export const schema = z.object({
  category: z.enum(categoryIds),
});

export type InputType = z.infer<typeof schema>;

export type DigestPoint = {
  text: string;
  source: string;
  link: string;
};

export type OutputType = {
  category: CategoryId;
  points: DigestPoint[];
  generatedAt: string;
};

export const getDigest = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({ category: validated.category });
  const result = await fetch(`/_api/digest?${query.toString()}`, {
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