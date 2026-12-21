import {
  generate as generateOutput,
  type OpenAIEnv,
} from "../../../openai/generate.ts";

export type Verse = { verse: number; text: string };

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
  bindings: Required<OpenAIEnv["Bindings"]>,
  source: Chapter,
  target: { code: string; name: string },
) {
  const { verses } = await generateOutput<{ verses: Verse[] }>(
    bindings,
    "chapter_translation",
    schema,
    [
      `Translate this full Bible chapter from ${sourceNames[source.language]} into ${target.name} (${target.code}).`,
      "Translate only the verse text. Use simple, modern words and natural phrasing while preserving the meaning.",
      "Return one translation per verse with its original number, in the same order.",
    ].join(" "),
    source.verses,
  );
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
