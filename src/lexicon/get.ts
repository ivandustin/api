import type { Context } from "hono";
import { type DatasetEnv, read as readDataset } from "../dataset/read.ts";
import { shard as shardWord } from "../dataset/shard.ts";
import type { OpenAIEnv } from "../openai/generate.ts";
import { generate as generateEntry } from "./generate.ts";

type Occurrence = { book: string; chapter: number; verse: number };

export async function get(context: Context<OpenAIEnv & DatasetEnv>) {
  const word = context.req.param("word");
  const hebrew = word && /^(?=\p{Letter})\p{Script=Hebrew}+$/u.test(word);
  if (!word || (!hebrew && !/^(?=\p{Letter})\p{Script=Greek}+$/u.test(word))) {
    return context.json({ error: "Word not found" }, 404);
  }

  let occurrences: Occurrence[] | undefined;
  try {
    const index = await readDataset<Record<string, Occurrence[]>>(
      context.env?.ASSETS,
      context.req.url,
      `/dataset/words/${hebrew ? "old" : "new"}/${shardWord(word)}.json`,
    );
    if (!index) {
      throw new Error("Missing word index");
    }
    occurrences = index[word];
  } catch {
    return context.json({ error: "Bible dataset unavailable" }, 502);
  }
  if (!occurrences) {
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
