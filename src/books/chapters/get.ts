import type { Context } from "hono";
import { type DatasetEnv, read as readDataset } from "../../dataset/read.ts";

export async function get(context: Context<DatasetEnv>) {
  const slug = context.req.param("book");
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return context.json({ error: "Book not found" }, 404);
  }

  const chapter = context.req.param("chapter");
  if (
    chapter !== undefined &&
    (!/^[1-9]\d*$/.test(chapter) || !Number.isSafeInteger(Number(chapter)))
  ) {
    return context.json({ error: "Chapter not found" }, 404);
  }

  try {
    const assets = context.env?.ASSETS;
    const origin = context.req.url;
    const path = `/dataset/books/${slug}`;
    if (chapter !== undefined) {
      const text = await readDataset(assets, origin, `${path}/${chapter}.json`);
      if (text) {
        return context.json(text);
      }
    }

    const chapters = await readDataset<number[]>(
      assets,
      origin,
      `${path}/chapters.json`,
    );
    if (!chapters) {
      return context.json({ error: "Book not found" }, 404);
    }
    if (chapter === undefined) {
      return context.json(chapters);
    }
    if (chapters.includes(Number(chapter))) {
      throw new Error("Missing chapter asset");
    }
    return context.json({ error: "Chapter not found" }, 404);
  } catch {
    return context.json({ error: "Bible dataset unavailable" }, 502);
  }
}
