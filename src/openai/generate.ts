export type OpenAIEnv = {
  Bindings: { OPENAI?: string; MODEL?: string; EFFORT?: string };
};

export async function generate<T>(
  { OPENAI, MODEL, EFFORT }: Required<OpenAIEnv["Bindings"]>,
  name: string,
  schema: object,
  instructions: string,
  input: unknown,
): Promise<T> {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      reasoning: { effort: EFFORT },
      store: false,
      instructions,
      input: JSON.stringify(input),
      text: { format: { type: "json_schema", name, strict: true, schema } },
    }),
  });
  if (!response.ok) {
    throw new Error(`OpenAI returned HTTP ${response.status}`);
  }

  const result = await response.json<{
    status: string;
    output: { type: string; content?: { type: string; text?: string }[] }[];
  }>();
  const content = result.output.find(({ type }) => type === "message")?.content;
  const output = content?.find(({ type }) => type === "output_text")?.text;
  if (
    result.status !== "completed" ||
    !output ||
    content?.some(({ type }) => type === "refusal")
  ) {
    throw new Error("OpenAI did not return a completed response");
  }

  return JSON.parse(output);
}
