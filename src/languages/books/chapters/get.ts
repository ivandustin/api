import type { Context } from "hono";
import {
  type Chapter,
  type TranslationEnv,
  translate as translateChapter,
} from "./translate.ts";

export async function get(context: Context<TranslationEnv>) {
  const { language, book, chapter } = context.req.param();
  if (!language) {
    return context.json({ error: "Language not found" }, 404);
  }
  if (!book || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(book)) {
    return context.json({ error: "Book not found" }, 404);
  }
  if (
    !chapter ||
    !/^[1-9]\d*$/.test(chapter) ||
    !Number.isSafeInteger(Number(chapter))
  ) {
    return context.json({ error: "Chapter not found" }, 404);
  }

  const origin = new URL(context.req.url).origin;

  try {
    const response = await fetch(`${origin}/languages`);
    if (!response.ok) {
      throw new Error("Language list unavailable");
    }
    const languages = await response.json<{ code: string; name: string }[]>();
    const target = languages.find(({ code }) => code === language);
    if (!target) {
      return context.json({ error: "Language not found" }, 404);
    }

    const chapterPath = `/books/${book}/chapters/${chapter}`;
    const sourcePath =
      language === "en" ? chapterPath : `/languages/en${chapterPath}`;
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
    return context.json({ book, chapter: Number(chapter), language, verses });
  } catch {
    return context.json({ error: "Chapter translation unavailable" }, 502);
  }
}
