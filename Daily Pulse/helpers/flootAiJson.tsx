import { flootAi } from "@floot/ai";

type JsonSchema = Record<string, unknown>;

/**
 * Server-side: one gpt-6-luna call (fast, low cost) whose answer must be JSON matching `schema`
 * (OpenAI strict structured output). Throws the @floot/ai error classes unchanged so endpoints
 * can map them with aiErrorResponse.
 */
export async function flootAiJson<T>(options: {
  name: string;
  instructions: string;
  input: string;
  schema: JsonSchema;
  effort?: "none" | "low" | "medium";
  maxOutputTokens?: number;
}): Promise<{ data: T; creditsUsed: number }> {
  const response = await flootAi.chat({
    model: "gpt-6-luna",
    reasoning: { effort: options.effort ?? "low" },
    instructions: options.instructions,
    input: options.input,
    max_output_tokens: options.maxOutputTokens ?? 2000,
    text: {
      format: { type: "json_schema", name: options.name, strict: true, schema: options.schema },
    },
  } as any);

  const r = response as any;
  const text: string =
    typeof r.output_text === "string" && r.output_text
      ? r.output_text
      : ((r.output ?? []) as any[])
          .filter((o) => o.type === "message")
          .flatMap((o) => o.content ?? [])
          .filter((c) => c.type === "output_text")
          .map((c) => c.text as string)
          .join("");

  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error(`AI returned no JSON (status ${r.status ?? "unknown"})`);
  return { data: JSON.parse(text.slice(start, end + 1)) as T, creditsUsed: r.flootCredits?.consumed ?? 0 };
}