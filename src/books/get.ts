import type { Context } from "hono";
import { load as loadBooks } from "./load.ts";
import { bookPath } from "./path.ts";

export async function get(context: Context) {
  try {
    const files = await loadBooks();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    const books = [];

    for (const [path, bytes] of files) {
      const match = bookPath.exec(path);
      if (!match) {
        continue;
      }

      const [, testament, order, slug] = match;
      const csv = decoder.decode(bytes);
      // Match each run of rows with the same chapter number.
      const chapters = new Set(
        Array.from(
          csv.matchAll(/\n([1-9]\d*),[^\n]*(?:\n\1,[^\n]*)*/g),
          ([, chapter]) => chapter,
        ),
      );
      if (!/^chapter,verse,word\r?\n/.test(csv) || chapters.size === 0) {
        throw new Error("Invalid Bible CSV");
      }

      const name = slug
        .replaceAll("-", " ")
        .replace(/\b(?!of\b)[a-z]/g, (letter) => letter.toUpperCase());
      books.push({
        order: Number(order),
        slug,
        name,
        testament,
        chapterCount: chapters.size,
      });
    }

    if (
      !books.some(({ testament }) => testament === "old") ||
      !books.some(({ testament }) => testament === "new")
    ) {
      throw new Error("Incomplete Bible catalog");
    }

    books.sort(
      (first, second) =>
        second.testament.localeCompare(first.testament) ||
        first.order - second.order,
    );
    return context.json(
      books.map(({ slug, name, testament, chapterCount }) => ({
        slug,
        name,
        testament,
        chapterCount,
      })),
    );
  } catch {
    return context.json({ error: "Bible dataset unavailable" }, 502);
  }
}
