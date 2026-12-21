import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import { gzipSync } from "node:zlib";
import app from "../../src/index.ts";

const bindings = { OPENAI: "test-key", MODEL: "test-model", EFFORT: "medium" };
const dictionary = {
  lemma: "ברא",
  meanings: ["create", "form"],
  grammar: {
    partOfSpeech: "verb",
    inflection: "third-person masculine singular",
  },
  pronunciation: { ipa: "baˈʁa", tradition: "Modern Hebrew" },
  etymology: null,
};
const files = [
  ["old/02-exodus.csv", "2,5,ברא\n"],
  ["new/01-matthew.csv", "3,2,ΛΟΓΟΣ\n3,2,ברא\n"],
  ["old/01-genesis.csv", "1,1,ברא\r\n1,4,בראת\r\n1,7,ברא\r\n1,1,ברא"],
];
const tar = files.flatMap(([path, rows]) => {
  const csv = Buffer.from(`chapter,verse,word\n${rows}`);
  const header = Buffer.alloc(512);
  header.write(`bible-revision/data/${path}`);
  header.write(csv.length.toString(8).padStart(11, "0"), 124);
  header.write("0", 156);
  return [header, csv, Buffer.alloc((512 - (csv.length % 512)) % 512)];
});
const archive = Uint8Array.from(
  gzipSync(Buffer.concat([...tar, Buffer.alloc(1024)])),
);

function mockServices(t: TestContext, entry: object = dictionary) {
  return t.mock.method(
    globalThis,
    "fetch",
    async (url: string, _options?: RequestInit) => {
      if (url === "https://api.github.com/repos/ivandustin/bible/tarball") {
        return new Response(archive);
      }
      assert.equal(url, "https://api.openai.com/v1/responses");
      return Response.json({
        status: "completed",
        output: [
          {
            type: "message",
            content: [{ type: "output_text", text: JSON.stringify(entry) }],
          },
        ],
      });
    },
  );
}

test("GET /lexicon returns an English dictionary entry and distinct references in source order", async (t) => {
  const fetchServices = mockServices(t);
  const word = "ברא";
  const response = await app.request(
    `/lexicon/${encodeURIComponent(word)}`,
    {},
    bindings,
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), null);
  assert.deepEqual(await response.json(), {
    word,
    language: "he",
    ...dictionary,
    occurrences: [
      { book: "genesis", chapter: 1, verse: 1 },
      { book: "genesis", chapter: 1, verse: 7 },
      { book: "exodus", chapter: 2, verse: 5 },
    ],
  });

  assert.equal(fetchServices.mock.callCount(), 2);
  const [, datasetOptions] = fetchServices.mock.calls[0].arguments;
  const [, modelOptions] = fetchServices.mock.calls[1].arguments;
  assert.equal(new Headers(datasetOptions?.headers).get("Cache-Control"), null);
  assert.equal(new Headers(modelOptions?.headers).get("Cache-Control"), null);
  assert.equal(
    new Headers(modelOptions?.headers).get("Authorization"),
    "Bearer test-key",
  );
  const request = JSON.parse(String(modelOptions?.body));
  assert.equal(request.model, bindings.MODEL);
  assert.deepEqual(request.reasoning, { effort: bindings.EFFORT });
  assert.deepEqual(JSON.parse(request.input), { word, language: "Hebrew" });
  assert.match(request.instructions, /dictionary entry in English/);
  assert.equal(request.text.format.type, "json_schema");
  assert.equal(request.text.format.strict, true);
  assert.deepEqual(Object.keys(request.text.format.schema.properties), [
    "lemma",
    "meanings",
    "grammar",
    "pronunciation",
    "etymology",
  ]);
  assert.doesNotMatch(
    JSON.stringify(request),
    /bibl|testament|dataset|verse|genesis|exodus|occurrences/i,
  );
});

test("GET /lexicon finds exact uppercase Greek forms in the New Testament", async (t) => {
  const entry = {
    lemma: "λόγος",
    meanings: ["word", "speech"],
    grammar: {
      partOfSpeech: "noun",
      inflection: "nominative singular masculine",
    },
    pronunciation: { ipa: "ló.ɡos", tradition: "Classical Attic Greek" },
    etymology: "From λέγω.",
  };
  const fetchServices = mockServices(t, entry);
  const word = "ΛΟΓΟΣ";
  const response = await app.request(
    `/lexicon/${encodeURIComponent(word)}`,
    {},
    bindings,
  );

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    word,
    language: "grc",
    ...entry,
    occurrences: [{ book: "matthew", chapter: 3, verse: 2 }],
  });
  const [, options] = fetchServices.mock.calls[1].arguments;
  assert.deepEqual(JSON.parse(JSON.parse(String(options?.body)).input), {
    word,
    language: "Ancient Greek",
  });
});

test("GET /lexicon rejects invalid scripts and parameters before fetching", async (t) => {
  const fetchServices = mockServices(t);

  for (const word of ["latin", "בראΛ", "ברא\n", "ברא אור", "%ZZ"]) {
    const response = await app.request(
      `/lexicon/${encodeURIComponent(word)}`,
      {},
      bindings,
    );
    assert.equal(response.status, 404);
  }
  assert.equal((await app.request("/lexicon")).status, 404);
  assert.equal(fetchServices.mock.callCount(), 0);
});

test("GET /lexicon rejects unattested spellings before calling OpenAI", async (t) => {
  const fetchServices = mockServices(t);

  for (const word of ["בר", "בָּרָא", "λογος"]) {
    const response = await app.request(
      `/lexicon/${encodeURIComponent(word)}`,
      {},
      bindings,
    );
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: "Word not found" });
  }
  assert.equal(fetchServices.mock.callCount(), 3);
  for (const call of fetchServices.mock.calls) {
    assert.match(String(call.arguments[0]), /\/tarball$/);
  }
});

test("GET /lexicon reports unavailable dataset and model services", async (t) => {
  const path = `/lexicon/${encodeURIComponent("ברא")}`;
  const fetchServices = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  assert.equal((await app.request(path, {}, bindings)).status, 502);
  assert.equal(fetchServices.mock.callCount(), 1);

  fetchServices.mock.mockImplementationOnce(async () => new Response(archive));
  assert.equal((await app.request(path)).status, 503);
  assert.equal(fetchServices.mock.callCount(), 2);

  fetchServices.mock.mockImplementationOnce(async () => new Response(archive));
  const response = await app.request(path, {}, bindings);
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), {
    error: "Lexicon entry unavailable",
  });
  assert.equal(fetchServices.mock.callCount(), 4);
});
