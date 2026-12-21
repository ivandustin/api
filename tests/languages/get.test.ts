import assert from "node:assert/strict";
import { test } from "node:test";
import app from "../../src/index.ts";

const datasetUrl =
  "https://raw.githubusercontent.com/google-research/url-nlp/main/linguameta/linguameta.tsv";
const header = "bcp_47_code\tiso_639_3_code\tenglish_name";

test("GET /languages returns codes and names from LinguaMeta", async (t) => {
  const fetchDataset = t.mock.method(globalThis, "fetch", async () => {
    return new Response(`${header}\nen\teng\tEnglish\nes\tspa\tSpanish\n`);
  });

  const response = await app.request("/languages");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), null);
  assert.deepEqual(await response.json(), [
    { code: "en", name: "English" },
    { code: "es", name: "Spanish" },
  ]);

  assert.deepEqual(fetchDataset.mock.calls[0]?.arguments, [datasetUrl]);
});

test("GET /languages returns 502 when GitHub responds with an error", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    return new Response(null, { status: 503 });
  });

  const response = await app.request("/languages");
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), {
    error: "Language dataset unavailable",
  });
});

test("GET /languages returns 502 when the fetch fails", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("Connection failed");
  });

  const response = await app.request("/languages");
  assert.equal(response.status, 502);
});

test("GET /languages returns 502 for an invalid catalog", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    return new Response(`${header}\nen\teng\t\n`);
  });

  const response = await app.request("/languages");
  assert.equal(response.status, 502);
});
