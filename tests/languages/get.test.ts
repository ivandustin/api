import assert from "node:assert/strict";
import { test } from "node:test";
import app from "../../src/index.ts";

test("GET /languages returns codes and names from the generated catalog", async (t) => {
  const languages = [
    { code: "en", name: "English" },
    { code: "es", name: "Spanish" },
  ];
  const fetch = t.mock.fn(async (url: URL) => {
    assert.equal(url.pathname, "/dataset/languages.json");
    return Response.json(languages);
  });

  const response = await app.request("/languages", {}, { ASSETS: { fetch } });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), languages);
  assert.equal(fetch.mock.callCount(), 1);
});

test("GET /languages returns 502 for missing, unavailable, or invalid assets", async () => {
  const assets = [
    undefined,
    { fetch: async () => new Response(null, { status: 404 }) },
    { fetch: async () => new Response(null, { status: 503 }) },
    { fetch: async () => new Response("invalid JSON") },
    { fetch: async () => Response.json({}) },
  ];

  for (const ASSETS of assets) {
    const response = await app.request("/languages", {}, { ASSETS });
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), {
      error: "Language dataset unavailable",
    });
  }
});
