import assert from "node:assert/strict";
import { test } from "node:test";
import app from "../../src/index.ts";
import { assets as datasetAssets } from "../dataset/assets.ts";

test("GET /books serves the generated catalog in dataset order", async () => {
  const ASSETS = datasetAssets([
    ["old/10-song-of-solomon", "1,1,שיר"],
    ["new/01-matthew", "1,1,ΒΙΒΛΟΣ"],
    ["old/02-genesis", "1,1,בראשית\n3,1,יהי\n1,2,ברא"],
  ]);

  const response = await app.request("/books", {}, { ASSETS });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), [
    { slug: "genesis", name: "Genesis", testament: "old", chapterCount: 2 },
    {
      slug: "song-of-solomon",
      name: "Song of Solomon",
      testament: "old",
      chapterCount: 1,
    },
    { slug: "matthew", name: "Matthew", testament: "new", chapterCount: 1 },
  ]);
});

test("GET /books returns 502 when the catalog is unavailable", async () => {
  assert.equal((await app.request("/books")).status, 502);
  const ASSETS = { fetch: async () => new Response(null, { status: 404 }) };
  assert.equal((await app.request("/books", {}, { ASSETS })).status, 502);
});

test("the Worker does not expose internal asset paths", async () => {
  const ASSETS = { fetch: async () => Response.json([]) };
  const response = await app.request("/dataset/books.json", {}, { ASSETS });
  assert.equal(response.status, 404);
});
