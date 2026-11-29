import { z } from "zod";
import superjson from "superjson";

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const schema = z.object({
  date: dateSchema,
});

export type InputType = z.infer<typeof schema>;

export type QuizQuestion = {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
  source: string;
  link: string;
};

export type OutputType = {
  date: string;
  questions: QuizQuestion[];
};

export const getQuiz = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const result = await fetch(`/_api/quiz?${new URLSearchParams({ date: validated.date }).toString()}`, {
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