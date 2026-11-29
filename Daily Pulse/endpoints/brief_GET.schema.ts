import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  url: z.string().url().max(2000),
  title: z.string().trim().min(3).max(300),
  source: z.string().trim().max(120).default(""),
  snippet: z.string().trim().max(600).default(""),
});

export type InputType = z.input<typeof schema>;

export type BriefSource = {
  publisher: string;
  title: string;
  url: string;
  publishedAt: string | null;
  /** True for the story the reader tapped. */
  isOriginal: boolean;
};

export type BriefPerspective = {
  publisher: string;
  angle: string;
};

export type OutputType = {
  /** What happened, in a few sentences. */
  summary: string;
  keyFacts: string[];
  whyItMatters: string;
  /** Background; "" when the sources give none. */
  context: string;
  /** What happens next; "" when the sources don't say. */
  whatsNext: string;
  /** How each outlet frames the story; empty when only one source was used. */
  perspectives: BriefPerspective[];
  /** Every outlet the brief drew on; the tapped story comes first. */
  sources: BriefSource[];
  /** "article": the tapped story was read in full; "coverage": built from other outlets' reports; "headline": only the headline and preview. */
  basedOn: "article" | "coverage" | "headline";
  readSeconds: number;
  generatedAt: string;
};

export const getBrief = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({
    url: validated.url,
    title: validated.title,
    source: validated.source,
    snippet: validated.snippet,
  });
  const result = await fetch(`/_api/brief?${query.toString()}`, {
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
