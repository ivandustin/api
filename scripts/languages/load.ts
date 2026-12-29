import { parse as parseLanguages } from "./parse.ts";

export async function load(revision: string) {
  const response = await fetch(
    `https://raw.githubusercontent.com/google-research/url-nlp/${revision}/linguameta/linguameta.tsv`,
  );
  if (!response.ok) {
    throw new Error(`LinguaMeta returned HTTP ${response.status}`);
  }

  return parseLanguages(await response.text());
}
