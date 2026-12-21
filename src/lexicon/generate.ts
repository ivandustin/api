import {
  generate as generateOutput,
  type OpenAIEnv,
} from "../openai/generate.ts";

type DictionaryEntry = {
  lemma: string;
  meanings: string[];
  grammar: { partOfSpeech: string; inflection: string | null };
  pronunciation: { ipa: string; tradition: string };
  etymology: string | null;
};

const schema = {
  type: "object",
  properties: {
    lemma: { type: "string", description: "The dictionary headword." },
    meanings: {
      type: "array",
      items: { type: "string" },
      description: "Short English definitions of the main senses.",
    },
    grammar: {
      type: "object",
      properties: {
        partOfSpeech: { type: "string" },
        inflection: {
          type: ["string", "null"],
          description: "Inflection of the given form, when applicable.",
        },
      },
      required: ["partOfSpeech", "inflection"],
      additionalProperties: false,
    },
    pronunciation: {
      type: "object",
      properties: {
        ipa: { type: "string", description: "IPA for the given form." },
        tradition: {
          type: "string",
          description: "The pronunciation tradition used.",
        },
      },
      required: ["ipa", "tradition"],
      additionalProperties: false,
    },
    etymology: {
      type: ["string", "null"],
      description: "The origin or derivation, if known.",
    },
  },
  required: ["lemma", "meanings", "grammar", "pronunciation", "etymology"],
  additionalProperties: false,
};

export function generate(
  bindings: Required<OpenAIEnv["Bindings"]>,
  word: string,
  language: "Hebrew" | "Ancient Greek",
) {
  return generateOutput<DictionaryEntry>(
    bindings,
    "dictionary_entry",
    schema,
    "Write a general dictionary entry in English for the given word form and language.",
    { word, language },
  );
}
