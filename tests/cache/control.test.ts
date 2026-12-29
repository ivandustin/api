import assert from "node:assert/strict";
import { test } from "node:test";
import app from "../../src/index.ts";

test("sets browser and edge cache lifetimes for GET and HEAD responses", async () => {
  for (const method of ["GET", "HEAD"]) {
    const response = await app.request("/", { method });

    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("Cache-Control"),
      "public, max-age=60, s-maxage=31536000",
    );
  }
});

test("sets both cache lifetimes on an existing R2 response", async () => {
  const cache = {
    async get(key: string) {
      assert.equal(key, "/");
      return {
        body: '{"name":"Cached Bible API"}',
        customMetadata: { headers: '[["Content-Type","application/json"]]' },
      };
    },
  } as unknown as R2Bucket;

  const response = await app.request("/?example=1", {}, { CACHE: cache });

  assert.deepEqual(await response.json(), { name: "Cached Bible API" });
  assert.equal(
    response.headers.get("Cache-Control"),
    "public, max-age=60, s-maxage=31536000",
  );
});

test("omits Cache-Control on a missing resource", async () => {
  const response = await app.request("/missing");

  assert.equal(response.status, 404);
  assert.equal(response.headers.get("Cache-Control"), null);
});
