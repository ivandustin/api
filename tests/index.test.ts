import assert from "node:assert/strict";
import { test } from "node:test";
import app from "../src/index.ts";

test("GET / returns the API name", async () => {
  const response = await app.request("/");

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { name: "Bible API" });
});

test("GET /missing returns 404", async () => {
  const response = await app.request("/missing");

  assert.equal(response.status, 404);
});
