import type { Context } from "hono";
import { bookPath, githubHeaders, repository } from "../path.ts";
import { find as findBook } from "./find.ts";
import { parse as parseChapters } from "./parse.ts";

export async function get(context: Context) {
  const slug = context.req.param("book");
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return context.json({ error: "Book not found" }, 404);
  }

  const chapterParam = context.req.param("chapter");
  const chapter = Number(chapterParam);
  if (
    chapterParam !== undefined &&
    (!/^[1-9]\d*$/.test(chapterParam) || !Number.isSafeInteger(chapter))
  ) {
    return context.json({ error: "Chapter not found" }, 404);
  }

  try {
    const path = await findBook(slug);
    if (!path) {
      return context.json({ error: "Book not found" }, 404);
    }

    const response = await fetch(`${repository}/contents/${path}`, {
      headers: { ...githubHeaders, Accept: "application/vnd.github.raw+json" },
    });

    if (!response.ok) {
      throw new Error(`Bible dataset returned HTTP ${response.status}`);
    }

    const chapters = parseChapters(await response.text());
    if (chapterParam === undefined) {
      return context.json([...chapters.keys()]);
    }

    const verses = chapters.get(chapter);
    if (!verses) {
      return context.json({ error: "Chapter not found" }, 404);
    }

    return context.json({
      book: slug,
      chapter,
      language: bookPath.exec(path)?.[1] === "old" ? "he" : "grc",
      verses: Array.from(verses, ([verse, words]) => ({
        verse,
        text: words.join(" "),
      })),
    });
  } catch {
    return context.json({ error: "Bible dataset unavailable" }, 502);
  }
}
