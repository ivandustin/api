import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import app from "../../../src/index.ts";

const header = "chapter,verse,word";
const genesis = "/books/genesis/chapters";

function mockDataset(t: TestContext, csv: Response) {
  return t.mock.method(
    globalThis,
    "fetch",
    async (url: string, _options?: RequestInit) => {
      if (url.endsWith("/git/trees/HEAD?recursive=1")) {
        return Response.json({
          tree: [
            { path: "data/old/01-genesis.csv", type: "blob" },
            { path: "data/new/01-matthew.csv", type: "blob" },
          ],
          truncated: false,
        });
      }

      return csv;
    },
  );
}

test("GET /books/:book/chapters lists distinct source chapter numbers in row order", async (t) => {
  mockDataset(
    t,
    new Response(`${header}\r\n3,1,אלהים\r\n1,1,בראשית\r\n3,2,יהי\r\n`),
  );

  const response = await app.request(genesis);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), [3, 1]);
});

test("GET /books/:book/chapters/:chapter joins original Hebrew words and preserves verse numbers", async (t) => {
  const fetchDataset = mockDataset(
    t,
    new Response(
      `${header}\n1,1,בראשית\n1,3,יהי\n1,1,ברא\n2,1,אלהים\n1,3,אור\n`,
    ),
  );

  const response = await app.request(`${genesis}/1`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), null);
  assert.deepEqual(await response.json(), {
    book: "genesis",
    chapter: 1,
    language: "he",
    verses: [
      { verse: 1, text: "בראשית ברא" },
      { verse: 3, text: "יהי אור" },
    ],
  });
  const [url, options] = fetchDataset.mock.calls[1].arguments;
  assert.match(
    String(url),
    /^https:\/\/api\.github\.com\/repos\/ivandustin\/bible\/contents\/data\/old\/01-genesis\.csv$/,
  );
  const headers = new Headers(options?.headers);
  assert.equal(headers.get("Accept"), "application/vnd.github.raw+json");
  assert.equal(headers.get("Cache-Control"), null);
});

test("GET /books/matthew/chapters/1 reads the first New Testament file as Greek", async (t) => {
  const fetchDataset = mockDataset(
    t,
    new Response(`${header}\n1,1,ΒΙΒΛΟΣ\n1,1,ΓΕΝΕΣΕΩΣ\n`),
  );

  const response = await app.request("/books/matthew/chapters/1");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    book: "matthew",
    chapter: 1,
    language: "grc",
    verses: [{ verse: 1, text: "ΒΙΒΛΟΣ ΓΕΝΕΣΕΩΣ" }],
  });
  assert.match(
    String(fetchDataset.mock.calls[1].arguments[0]),
    /\/data\/new\/01-matthew\.csv$/,
  );
});

test("Malformed book and chapter parameters return 404 before fetching", async (t) => {
  const fetchDataset = t.mock.method(globalThis, "fetch");

  for (const path of [
    "/books/INVALID/chapters",
    `${genesis}/0`,
    `${genesis}/1e0`,
    `${genesis}/9007199254740992`,
  ]) {
    assert.equal((await app.request(path)).status, 404);
  }
  assert.equal(fetchDataset.mock.callCount(), 0);
});

test("A chapter missing from the source returns 404", async (t) => {
  mockDataset(t, new Response(`${header}\n1,1,בראשית\n3,1,יהי\n`));

  assert.equal((await app.request(`${genesis}/2`)).status, 404);
});

test("Unavailable or invalid source data returns 502", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  assert.equal((await app.request(genesis)).status, 502);

  t.mock.restoreAll();
  mockDataset(t, new Response(`${header}\n1,1\n`));
  assert.equal((await app.request(`${genesis}/1`)).status, 502);
});

test("Unknown book slugs return 404 without fetching a CSV", async (t) => {
  const fetchDataset = mockDataset(t, new Response());
  assert.equal((await app.request("/books/missing/chapters")).status, 404);
  assert.equal(fetchDataset.mock.callCount(), 1);
});
