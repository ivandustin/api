import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import app from "../../src/index.ts";
import { assets as datasetAssets } from "../dataset/assets.ts";

const ASSETS = datasetAssets([
  ["old/02-exodus", "2,5,ברא\n"],
  ["new/01-matthew", "3,2,ΛΟΓΟΣ\n3,2,ברא\n"],
  ["old/01-genesis", "1,1,ברא\r\n1,4,בראת\r\n1,7,ברא\r\n1,1,ברא"],
]);
const bindings = {
  ASSETS,
  OPENAI: "test-key",
  MODEL: "test-model",
  EFFORT: "medium",
};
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
function mockServices(t: TestContext, entry: object = dictionary) {
  return t.mock.method(
    globalThis,
    "fetch",
    async (url: string, _options?: RequestInit) => {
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

  assert.equal(fetchServices.mock.callCount(), 1);
  const [, modelOptions] = fetchServices.mock.calls[0].arguments;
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
  const [, options] = fetchServices.mock.calls[0].arguments;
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
  assert.equal(fetchServices.mock.callCount(), 0);
});

test("GET /lexicon reports unavailable dataset and model services", async (t) => {
  const path = `/lexicon/${encodeURIComponent("ברא")}`;
  const fetchServices = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  const unavailable = {
    fetch: async () => new Response(null, { status: 503 }),
  };
  assert.equal(
    (await app.request(path, {}, { ...bindings, ASSETS: unavailable })).status,
    502,
  );
  assert.equal((await app.request(path, {}, { ASSETS })).status, 503);
  assert.equal(fetchServices.mock.callCount(), 0);

  const response = await app.request(path, {}, bindings);
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), {
    error: "Lexicon entry unavailable",
  });
  assert.equal(fetchServices.mock.callCount(), 1);
});
