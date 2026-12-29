import { bookPath } from "../../src/books/path.ts";
import { shardCount, shard as shardWord } from "../../src/dataset/shard.ts";
import { parse as parseRows } from "./parse.ts";

type Testament = "old" | "new";
type Occurrence = { book: string; chapter: number; verse: number };

export function* index(files: ReadonlyMap<string, Uint8Array>) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const books = Array.from(files).flatMap(([path, bytes]) => {
    const match = bookPath.exec(path);
    if (!match) {
      return [];
    }
    const [, testament, order, slug] = match;
    return [
      { testament: testament as Testament, order: Number(order), slug, bytes },
    ];
  });
  books.sort(
    (first, second) =>
      second.testament.localeCompare(first.testament) ||
      first.order - second.order,
  );

  const catalog = [];
  const slugs = new Set<string>();
  for (const testament of ["old", "new"] as const) {
    const testamentBooks = books.filter((book) => book.testament === testament);
    if (testamentBooks.length === 0) {
      throw new Error(`Missing ${testament} testament`);
    }
    const shards = Array.from(
      { length: shardCount },
      () => new Map<string, Occurrence[]>(),
    );
    for (const { slug, bytes } of testamentBooks) {
      if (slugs.has(slug)) {
        throw new Error(`Duplicate book: ${slug}`);
      }
      slugs.add(slug);

      const chapters = new Map<number, Map<number, string[]>>();
      const seen = new Set<string>();
      for (const { chapter, verse, word } of parseRows(decoder.decode(bytes))) {
        let verses = chapters.get(chapter);
        if (!verses) {
          verses = new Map();
          chapters.set(chapter, verses);
        }
        const words = verses.get(verse);
        if (words) {
          words.push(word);
        } else {
          verses.set(verse, [word]);
        }

        const reference = `${chapter},${verse},${word}`;
        if (!seen.has(reference)) {
          seen.add(reference);
          const shard = shards[shardWord(word)];
          const occurrence = { book: slug, chapter, verse };
          const occurrences = shard.get(word);
          if (occurrences) {
            occurrences.push(occurrence);
          } else {
            shard.set(word, [occurrence]);
          }
        }
      }

      const prefix = `dataset/books/${slug}`;
      yield [`${prefix}/chapters.json`, [...chapters.keys()]] as const;
      for (const [chapter, verses] of chapters) {
        yield [
          `${prefix}/${chapter}.json`,
          {
            book: slug,
            chapter,
            language: testament === "old" ? "he" : "grc",
            verses: Array.from(verses, ([verse, words]) => ({
              verse,
              text: words.join(" "),
            })),
          },
        ] as const;
      }

      catalog.push({
        slug,
        name: slug
          .replaceAll("-", " ")
          .replace(/\b(?!of\b)[a-z]/g, (letter) => letter.toUpperCase()),
        testament,
        chapterCount: chapters.size,
      });
    }

    for (const [number, shard] of shards.entries()) {
      yield [
        `dataset/words/${testament}/${number}.json`,
        Object.fromEntries(shard),
      ] as const;
    }
  }

  yield ["dataset/books.json", catalog] as const;
}
