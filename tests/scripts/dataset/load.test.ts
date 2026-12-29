import assert from "node:assert/strict";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { load as loadDataset } from "../../../scripts/dataset/load.ts";

const revision = "0123456789abcdef0123456789abcdef01234567";

test("fetches the pinned GitHub tarball and reads CSV bytes", async (t) => {
  const csv = Buffer.from("chapter,verse,word\n1,1,בראשית\n");
  const header = Buffer.alloc(512);
  const path = "data/old/01-genesis.csv";
  header.write(`repo-revision/${path}`);
  header.write(csv.length.toString(8).padStart(11, "0"), 124);
  header.write("0", 156);
  const archive = gzipSync(
    Buffer.concat([
      header,
      csv,
      Buffer.alloc(512 - csv.length),
      Buffer.alloc(1024),
    ]),
  );
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, _options?: RequestInit) =>
      new Response(Uint8Array.from(archive)),
  );

  const files = await loadDataset(revision);

  assert.equal(fetch.mock.callCount(), 1);
  assert.deepEqual(fetch.mock.calls[0].arguments, [
    `https://api.github.com/repos/ivandustin/bible/tarball/${revision}`,
    { headers: { "User-Agent": "bible-api" } },
  ]);
  assert.deepEqual([...files.keys()], [path]);
  assert.deepEqual(files.get(path), Uint8Array.from(csv));
});
