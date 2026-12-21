import type { Context } from "hono";
import type { OpenAIEnv } from "../../../../openai/generate.ts";
import { resolve as resolveChapter } from "../resolve.ts";
import type { Verse } from "../translate.ts";
import { align as alignChapter } from "./align.ts";

export async function get(context: Context<OpenAIEnv>) {
  const origin = new URL(context.req.url).origin;

  try {
    const request = await resolveChapter(origin, context.req.param());
    if (request.error) {
      return context.json({ error: request.error }, 404);
    }
    const { book, chapter, path, target } = request;
    const original = await fetch(`${origin}${path}`);
    if (original.status === 404) {
      return context.json(await original.json<{ error: string }>(), 404);
    }
    if (!original.ok) {
      throw new Error("Original chapter unavailable");
    }

    const { OPENAI, MODEL, EFFORT } = context.env ?? {};
    if (!OPENAI || !MODEL || !EFFORT) {
      return context.json(
        { error: "Alignment service is not configured" },
        503,
      );
    }

    const translation = await fetch(
      `${origin}/languages/${encodeURIComponent(target.code)}${path}`,
    );
    if (translation.status === 404 || translation.status === 503) {
      return context.json(
        await translation.json<{ error: string }>(),
        translation.status,
      );
    }
    if (!translation.ok) {
      throw new Error("Chapter translation unavailable");
    }

    const source = await original.json<{
      language: "he" | "grc";
      verses: Verse[];
    }>();
    const translated = await translation.json<{
      verses: Verse[];
      englishVerses?: Verse[];
    }>();
    const verses = await alignChapter(
      { OPENAI, MODEL, EFFORT },
      source,
      translated,
      target,
    );
    return context.json({
      book,
      chapter,
      language: target.code,
      sourceLanguage: source.language,
      verses,
    });
  } catch {
    return context.json({ error: "Chapter alignment unavailable" }, 502);
  }
}
