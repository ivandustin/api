export type TranslationEnv = {
  Bindings: { OPENAI?: string; MODEL?: string; EFFORT?: string };
};

type Verse = { verse: number; text: string };

export type Chapter = {
  language: "he" | "grc" | "en";
  verses: Verse[];
};

const sourceNames = { he: "Hebrew", grc: "Ancient Greek", en: "English" };

const schema = {
  type: "object",
  properties: {
    verses: {
      type: "array",
      items: {
        type: "object",
        properties: { verse: { type: "integer" }, text: { type: "string" } },
        required: ["verse", "text"],
        additionalProperties: false,
      },
    },
  },
  required: ["verses"],
  additionalProperties: false,
};

export async function translate(
  { OPENAI, MODEL, EFFORT }: Required<TranslationEnv["Bindings"]>,
  source: Chapter,
  target: { code: string; name: string },
) {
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
      instructions: [
        `Translate this full Bible chapter from ${sourceNames[source.language]} into ${target.name} (${target.code}).`,
        "Translate only the verse text. Use simple, modern words and natural phrasing while preserving the meaning.",
        "Return one translation per verse with its original number, in the same order.",
      ].join(" "),
      input: JSON.stringify(source.verses),
      text: {
        format: {
          type: "json_schema",
          name: "chapter_translation",
          strict: true,
          schema,
        },
      },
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
    throw new Error("OpenAI did not return a completed translation");
  }

  const { verses }: { verses: Verse[] } = JSON.parse(output);
  if (
    !Array.isArray(verses) ||
    verses.length !== source.verses.length ||
    verses.some(
      (verse, index) =>
        verse?.verse !== source.verses[index].verse ||
        typeof verse.text !== "string" ||
        !verse.text.trim(),
    )
  ) {
    throw new Error("Translation did not preserve the source verses");
  }

  return verses.map(({ verse, text }) => ({ verse, text }));
}
