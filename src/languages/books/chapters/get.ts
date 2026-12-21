import type { Context } from "hono";
import type { OpenAIEnv } from "../../../openai/generate.ts";
import { resolve as resolveChapter } from "./resolve.ts";
import { type Chapter, translate as translateChapter } from "./translate.ts";

export async function get(context: Context<OpenAIEnv>) {
  const origin = new URL(context.req.url).origin;

  try {
    const request = await resolveChapter(origin, context.req.param());
    if (request.error) {
      return context.json({ error: request.error }, 404);
    }
    const { book, chapter, path, target } = request;
    const language = target.code;
    const sourcePath = language === "en" ? path : `/languages/en${path}`;
    const sourceResponse = await fetch(`${origin}${sourcePath}`);
    if (sourceResponse.status === 404 || sourceResponse.status === 503) {
      return context.json(
        await sourceResponse.json<{ error: string }>(),
        sourceResponse.status,
      );
    }
    if (!sourceResponse.ok) {
      throw new Error("Source chapter unavailable");
    }

    const source = await sourceResponse.json<Chapter>();
    const { OPENAI, MODEL, EFFORT } = context.env ?? {};
    if (!OPENAI || !MODEL || !EFFORT) {
      return context.json(
        { error: "Translation service is not configured" },
        503,
      );
    }

    const verses = await translateChapter(
      { OPENAI, MODEL, EFFORT },
      source,
      target,
    );
    return context.json({
      book,
      chapter,
      language,
      verses,
      ...(language === "en" ? {} : { englishVerses: source.verses }),
    });
  } catch {
    return context.json({ error: "Chapter translation unavailable" }, 502);
  }
}
