import type { Context } from "hono";
import { type DatasetEnv, read as readDataset } from "../dataset/read.ts";

export async function get(context: Context<DatasetEnv>) {
  try {
    const languages = await readDataset(
      context.env?.ASSETS,
      context.req.url,
      "/dataset/languages.json",
    );
    if (!Array.isArray(languages) || languages.length === 0) {
      throw new Error("Missing or invalid language catalog");
    }

    return context.json(languages);
  } catch {
    return context.json({ error: "Language dataset unavailable" }, 502);
  }
}
