import { bookPath } from "../books/path.ts";

export function find(
  files: ReadonlyMap<string, Uint8Array>,
  testament: "old" | "new",
  word: string,
) {
  const books = Array.from(files).flatMap(([path, bytes]) => {
    const match = bookPath.exec(path);
    if (!match || match[1] !== testament) {
      return [];
    }
    return [{ order: Number(match[2]), book: match[3], bytes }];
  });
  if (books.length === 0) {
    throw new Error("Missing testament in Bible archive");
  }

  books.sort((first, second) => first.order - second.order);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  // The route accepts only Hebrew or Greek script characters.
  const row = new RegExp(`^(([1-9]\\d*),([1-9]\\d*)),${word}\\r?$`, "gm");

  return books.flatMap(({ book, bytes }) => {
    const csv = decoder.decode(bytes);
    if (!/^chapter,verse,word\r?\n/.test(csv)) {
      throw new Error("Invalid Bible CSV");
    }

    const seen = new Set<string>();
    const references = [];
    for (const [, reference, chapter, verse] of csv.matchAll(row)) {
      if (!seen.has(reference)) {
        seen.add(reference);
        references.push({
          book,
          chapter: Number(chapter),
          verse: Number(verse),
        });
      }
    }
    return references;
  });
}
