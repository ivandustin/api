import {
  generate as generateOutput,
  type OpenAIEnv,
} from "../../../../openai/generate.ts";
import type { Verse } from "../translate.ts";
import { segment as segmentWords } from "./segment.ts";

const schema = {
  type: "object",
  properties: {
    verses: {
      type: "array",
      items: {
        type: "object",
        properties: {
          verse: { type: "integer" },
          mappings: {
            type: "array",
            items: { type: "array", items: { type: "integer" } },
          },
        },
        required: ["verse", "mappings"],
        additionalProperties: false,
      },
    },
  },
  required: ["verses"],
  additionalProperties: false,
};

export async function align(
  bindings: Required<OpenAIEnv["Bindings"]>,
  source: { language: "he" | "grc"; verses: Verse[] },
  translation: { verses: Verse[]; englishVerses?: Verse[] },
  target: { code: string; name: string },
) {
  const segmenter = segmentWords(target.code);
  const targets = new Map(
    translation.verses.map(({ verse, text }) => [verse, text]),
  );
  const english = new Map(
    translation.englishVerses?.map(({ verse, text }) => [verse, text]),
  );
  if (
    targets.size !== source.verses.length ||
    translation.verses.length !== targets.size ||
    (target.code !== "en" &&
      (english.size !== source.verses.length ||
        translation.englishVerses?.length !== english.size))
  ) {
    throw new Error("Alignment inputs do not contain matching verses");
  }

  const input = source.verses.map(({ verse, text }) => {
    const translatedText = targets.get(verse);
    const englishText = english.get(verse);
    if (
      !translatedText?.trim() ||
      (target.code !== "en" && !englishText?.trim())
    ) {
      throw new Error("Alignment inputs do not contain matching verses");
    }

    return {
      verse,
      sourceWords: text.split(" "),
      targetText: translatedText,
      targetWords: Array.from(segmenter.segment(translatedText))
        .filter(({ isWordLike }) => isWordLike)
        .map(({ segment }) => segment),
      ...(target.code === "en" ? {} : { englishText }),
    };
  });

  const sourceName = source.language === "he" ? "Hebrew" : "Ancient Greek";
  const { verses } = await generateOutput<{
    verses: { verse: number; mappings: number[][] }[];
  }>(
    bindings,
    "chapter_alignment",
    schema,
    [
      `Align the ${target.name} target words directly to the original ${sourceName} source words in this chapter.`,
      "When present, use englishText only as context.",
      "Return one mapping array per target word in targetWords order, using zero-based positions in sourceWords for that verse.",
      "Use an empty array for an added grammatical word with no direct source counterpart. A word can map to multiple source positions.",
      "Return every verse in the supplied order with its original verse number.",
    ].join(" "),
    input,
  );

  if (!Array.isArray(verses) || verses.length !== input.length) {
    throw new Error("Alignment did not preserve the source verses");
  }

  return input.map(({ verse, sourceWords, targetText, targetWords }, index) => {
    const result = verses[index];
    if (
      result?.verse !== verse ||
      !Array.isArray(result.mappings) ||
      result.mappings.length !== targetWords.length
    ) {
      throw new Error("Alignment did not map every target word");
    }

    const words = targetWords.map((text, position) => {
      const sourcePositions = result.mappings[position];
      if (
        !Array.isArray(sourcePositions) ||
        sourcePositions.some(
          (sourcePosition) =>
            !Number.isInteger(sourcePosition) ||
            sourcePosition < 0 ||
            sourcePosition >= sourceWords.length,
        ) ||
        new Set(sourcePositions).size !== sourcePositions.length
      ) {
        throw new Error("Alignment contains invalid source positions");
      }
      return { text, sourcePositions };
    });
    return { verse, text: targetText, sourceWords, words };
  });
}
