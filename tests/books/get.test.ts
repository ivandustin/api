import assert from "node:assert/strict";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import app from "../../src/index.ts";

test("GET /books derives book order and chapter counts from the latest archive", async (t) => {
  const files = [
    ["old/10-song-of-solomon.csv", "1,1,שיר"],
    ["new/01-matthew.csv", "1,1,ΒΙΒΛΟΣ"],
    ["old/02-genesis.csv", "1,1,בראשית\n3,1,יהי\n1,2,ברא"],
  ];
  const entries = files.flatMap(([path, rows]) => {
    const csv = Buffer.from(`chapter,verse,word\n${rows}\n`);
    const header = Buffer.alloc(512);
    header.write(`repo-latest/data/${path}`);
    header.write(csv.length.toString(8).padStart(11, "0"), 124);
    header.write("0", 156);
    return [header, csv, Buffer.alloc((512 - (csv.length % 512)) % 512)];
  });
  const archive = gzipSync(Buffer.concat([...entries, Buffer.alloc(1024)]));
  const fetchDataset = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(Uint8Array.from(archive)),
  );

  const response = await app.request("/books");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), null);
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
  assert.deepEqual(fetchDataset.mock.calls[0].arguments, [
    "https://api.github.com/repos/ivandustin/bible/tarball",
    { headers: { "User-Agent": "bible-api" } },
  ]);
});

test("GET /books returns 502 when the latest archive cannot be loaded", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  assert.equal((await app.request("/books")).status, 502);
});
