import assert from "node:assert/strict";
import { test } from "node:test";
import app from "../../../src/index.ts";
import { assets as datasetAssets } from "../../dataset/assets.ts";

const bindings = {
  ASSETS: datasetAssets([
    [
      "old/01-genesis",
      "3,1,אלהים\r\n1,1,בראשית\r\n1,3,יהי\r\n1,1,ברא\r\n1,3,אור\r\n",
    ],
    ["new/01-matthew", "1,1,ΒΙΒΛΟΣ\n1,1,ΓΕΝΕΣΕΩΣ\n"],
  ]),
};
const genesis = "/books/genesis/chapters";

test("GET /books/:book/chapters lists distinct source chapter numbers in row order", async () => {
  const response = await app.request(genesis, {}, bindings);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), [3, 1]);
});

test("GET /books/:book/chapters/:chapter joins original Hebrew words and preserves verse numbers", async () => {
  const response = await app.request(`${genesis}/1`, {}, bindings);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    book: "genesis",
    chapter: 1,
    language: "he",
    verses: [
      { verse: 1, text: "בראשית ברא" },
      { verse: 3, text: "יהי אור" },
    ],
  });
});

test("GET /books/matthew/chapters/1 serves the original Greek", async () => {
  const response = await app.request("/books/matthew/chapters/1", {}, bindings);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    book: "matthew",
    chapter: 1,
    language: "grc",
    verses: [{ verse: 1, text: "ΒΙΒΛΟΣ ΓΕΝΕΣΕΩΣ" }],
  });
});

test("Malformed book and chapter parameters return 404 before reading assets", async (t) => {
  const fetch = t.mock.fn(async () => Response.json([]));
  for (const path of [
    "/books/INVALID/chapters",
    `${genesis}/0`,
    `${genesis}/1e0`,
    `${genesis}/9007199254740992`,
  ]) {
    assert.equal(
      (await app.request(path, {}, { ASSETS: { fetch } })).status,
      404,
    );
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test("A chapter missing from the source returns 404", async () => {
  const response = await app.request(`${genesis}/2`, {}, bindings);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Chapter not found" });
});

test("Unavailable or invalid assets return 502", async () => {
  for (const ASSETS of [
    { fetch: async () => new Response(null, { status: 503 }) },
    { fetch: async () => new Response("invalid JSON") },
    {
      fetch: async (input: RequestInfo | URL) =>
        String(input).endsWith("/chapters.json")
          ? Response.json([1])
          : new Response(null, { status: 404 }),
    },
  ]) {
    assert.equal(
      (await app.request(`${genesis}/1`, {}, { ASSETS })).status,
      502,
    );
  }
});

test("Unknown book slugs return 404", async () => {
  const response = await app.request("/books/missing/chapters/1", {}, bindings);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Book not found" });
});
