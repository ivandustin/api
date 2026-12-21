import type { Context } from "hono";
import { parse as parseLanguages } from "./parse.ts";

const datasetUrl =
  "https://raw.githubusercontent.com/google-research/url-nlp/main/linguameta/linguameta.tsv";

export async function get(context: Context) {
  try {
    const response = await fetch(datasetUrl);

    if (!response.ok) {
      throw new Error(`LinguaMeta returned HTTP ${response.status}`);
    }

    return context.json(parseLanguages(await response.text()));
  } catch {
    return context.json({ error: "Language dataset unavailable" }, 502);
  }
}
