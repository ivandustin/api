import type { Context } from "hono";
import { load as loadBooks } from "../books/load.ts";
import type { OpenAIEnv } from "../openai/generate.ts";
import { find as findOccurrences } from "./find.ts";
import { generate as generateEntry } from "./generate.ts";

export async function get(context: Context<OpenAIEnv>) {
  const word = context.req.param("word");
  const hebrew = word && /^(?=\p{Letter})\p{Script=Hebrew}+$/u.test(word);
  if (!word || (!hebrew && !/^(?=\p{Letter})\p{Script=Greek}+$/u.test(word))) {
    return context.json({ error: "Word not found" }, 404);
  }

  let occurrences: ReturnType<typeof findOccurrences>;
  try {
    occurrences = findOccurrences(
      await loadBooks(),
      hebrew ? "old" : "new",
      word,
    );
  } catch {
    return context.json({ error: "Bible dataset unavailable" }, 502);
  }
  if (occurrences.length === 0) {
    return context.json({ error: "Word not found" }, 404);
  }

  const { OPENAI, MODEL, EFFORT } = context.env ?? {};
  if (!OPENAI || !MODEL || !EFFORT) {
    return context.json({ error: "Lexicon service is not configured" }, 503);
  }

  try {
    const { lemma, meanings, grammar, pronunciation, etymology } =
      await generateEntry(
        { OPENAI, MODEL, EFFORT },
        word,
        hebrew ? "Hebrew" : "Ancient Greek",
      );
    return context.json({
      word,
      language: hebrew ? "he" : "grc",
      lemma,
      meanings,
      grammar,
      pronunciation,
      etymology,
      occurrences,
    });
  } catch {
    return context.json({ error: "Lexicon entry unavailable" }, 502);
  }
}
