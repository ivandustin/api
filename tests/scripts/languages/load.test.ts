import assert from "node:assert/strict";
import { test } from "node:test";
import { load as loadLanguages } from "../../../scripts/languages/load.ts";

const revision = "0123456789abcdef0123456789abcdef01234567";

const header = "bcp_47_code\tiso_639_3_code\tenglish_name";

test("downloads and parses the pinned LinguaMeta catalog", async (t) => {
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(`${header}\nen\teng\tEnglish\nes\tspa\tSpanish\n`),
  );

  assert.deepEqual(await loadLanguages(revision), [
    { code: "en", name: "English" },
    { code: "es", name: "Spanish" },
  ]);
  assert.deepEqual(fetch.mock.calls[0].arguments, [
    `https://raw.githubusercontent.com/google-research/url-nlp/${revision}/linguameta/linguameta.tsv`,
  ]);
});

test("rejects an unavailable or invalid LinguaMeta dataset", async (t) => {
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  await assert.rejects(loadLanguages(revision), /LinguaMeta returned HTTP 503/);

  fetch.mock.mockImplementationOnce(
    async () => new Response(`${header}\nen\teng\t\n`),
  );
  await assert.rejects(
    loadLanguages(revision),
    /Incomplete LinguaMeta language/,
  );
});
