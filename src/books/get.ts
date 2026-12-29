import type { Context } from "hono";
import { type DatasetEnv, read as readDataset } from "../dataset/read.ts";

export async function get(context: Context<DatasetEnv>) {
  try {
    const books = await readDataset(
      context.env?.ASSETS,
      context.req.url,
      "/dataset/books.json",
    );
    if (!books) {
      throw new Error("Missing book catalog");
    }
    return context.json(books);
  } catch {
    return context.json({ error: "Bible dataset unavailable" }, 502);
  }
}
