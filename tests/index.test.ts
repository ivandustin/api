import assert from "node:assert/strict";
import { test } from "node:test";
import app from "../src/index.ts";

test("GET / returns the API name and cache directives", async () => {
  const response = await app.request("/");

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { name: "Bible API" });
  assert.equal(
    response.headers.get("Cache-Control"),
    "public, max-age=3600, s-maxage=31536000",
  );
});

test("GET /missing returns 404", async () => {
  const response = await app.request("/missing");

  assert.equal(response.status, 404);
});
