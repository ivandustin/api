import assert from "node:assert/strict";
import { test } from "node:test";
import app from "../../../../../src/index.ts";

const env = { OPENAI: "test-key", MODEL: "test-model", EFFORT: "low" };
const chapterPath = "/books/genesis/chapters/1";
const greekPath = "/books/john/chapters/1";
const openAIUrl = "https://api.openai.com/v1/responses";
const languages = [
  { code: "en", name: "English" },
  { code: "es", name: "Spanish" },
];
const originalVerses = [
  { verse: 1, text: "בראשית ברא" },
  { verse: 3, text: "יהי אור" },
];
const targetVerses = [
  { verse: 3, text: "Haya luz." },
  { verse: 1, text: "Al principio, creó." },
];
const englishVerses = [
  { verse: 3, text: "Let there be light." },
  { verse: 1, text: "In the beginning, he created." },
];
const mappings = [
  { verse: 1, mappings: [[], [0], [1]] },
  { verse: 3, mappings: [[0], [1]] },
];

function completed(verses: typeof mappings) {
  return Response.json({
    status: "completed",
    output: [
      { type: "reasoning" },
      {
        type: "message",
        content: [{ type: "output_text", text: JSON.stringify({ verses }) }],
      },
    ],
  });
}

test("aligns the cached translation directly to Hebrew with its English source paired by verse", async (t) => {
  const translationPath = `/languages/es${chapterPath}`;
  const upstream = t.mock.method(
    globalThis,
    "fetch",
    async (url: string, _options?: RequestInit) => {
      switch (url) {
        case "http://localhost/languages":
          return Response.json(languages);
        case `http://localhost${chapterPath}`:
          return Response.json({ language: "he", verses: originalVerses });
        case `http://localhost${translationPath}`:
          return Response.json({ verses: targetVerses, englishVerses });
        case openAIUrl:
          return completed(mappings);
        default:
          throw new Error(`Unexpected request to ${url}`);
      }
    },
  );

  const response = await app.request(`${translationPath}/alignment`, {}, env);

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), null);
  assert.deepEqual(await response.json(), {
    book: "genesis",
    chapter: 1,
    language: "es",
    sourceLanguage: "he",
    verses: [
      {
        verse: 1,
        text: "Al principio, creó.",
        sourceWords: ["בראשית", "ברא"],
        words: [
          { text: "Al", sourcePositions: [] },
          { text: "principio", sourcePositions: [0] },
          { text: "creó", sourcePositions: [1] },
        ],
      },
      {
        verse: 3,
        text: "Haya luz.",
        sourceWords: ["יהי", "אור"],
        words: [
          { text: "Haya", sourcePositions: [0] },
          { text: "luz", sourcePositions: [1] },
        ],
      },
    ],
  });
  assert.deepEqual(
    upstream.mock.calls.map(({ arguments: [url] }) => url),
    [
      "http://localhost/languages",
      `http://localhost${chapterPath}`,
      `http://localhost${translationPath}`,
      openAIUrl,
    ],
  );
  for (const {
    arguments: [, options],
  } of upstream.mock.calls) {
    assert.equal(new Headers(options?.headers).get("Cache-Control"), null);
  }
  const options = upstream.mock.calls[3].arguments[1];
  assert.equal(options?.method, "POST");
  assert.equal(
    new Headers(options?.headers).get("Authorization"),
    "Bearer test-key",
  );
  const body = JSON.parse(String(options?.body));
  assert.equal(body.model, env.MODEL);
  assert.deepEqual(body.reasoning, { effort: env.EFFORT });
  assert.equal(body.text.format.type, "json_schema");
  assert.equal(body.text.format.strict, true);
  assert.deepEqual(body.text.format.schema.required, ["verses"]);
  assert.match(
    body.instructions,
    /Spanish target words directly to the original Hebrew/,
  );
  assert.deepEqual(JSON.parse(body.input), [
    {
      verse: 1,
      sourceWords: ["בראשית", "ברא"],
      targetText: "Al principio, creó.",
      targetWords: ["Al", "principio", "creó"],
      englishText: "In the beginning, he created.",
    },
    {
      verse: 3,
      sourceWords: ["יהי", "אור"],
      targetText: "Haya luz.",
      targetWords: ["Haya", "luz"],
      englishText: "Let there be light.",
    },
  ]);
});

test("aligns English to Greek without a separate English context and allows several source positions", async (t) => {
  const upstream = t.mock.method(
    globalThis,
    "fetch",
    async (url: string, _options?: RequestInit) => {
      switch (url) {
        case "http://localhost/languages":
          return Response.json(languages);
        case `http://localhost${greekPath}`:
          return Response.json({
            language: "grc",
            verses: [{ verse: 1, text: "ἐν ἀρχῇ" }],
          });
        case `http://localhost/languages/en${greekPath}`:
          return Response.json({ verses: [{ verse: 1, text: "Initially." }] });
        case openAIUrl:
          return completed([{ verse: 1, mappings: [[0, 1]] }]);
        default:
          throw new Error(`Unexpected request to ${url}`);
      }
    },
  );

  const response = await app.request(
    `/languages/en${greekPath}/alignment`,
    {},
    env,
  );

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    book: "john",
    chapter: 1,
    language: "en",
    sourceLanguage: "grc",
    verses: [
      {
        verse: 1,
        text: "Initially.",
        sourceWords: ["ἐν", "ἀρχῇ"],
        words: [{ text: "Initially", sourcePositions: [0, 1] }],
      },
    ],
  });
  assert.equal(upstream.mock.callCount(), 4);
  const body = JSON.parse(String(upstream.mock.calls[3].arguments[1]?.body));
  assert.deepEqual(JSON.parse(body.input), [
    {
      verse: 1,
      sourceWords: ["ἐν", "ἀρχῇ"],
      targetText: "Initially.",
      targetWords: ["Initially"],
    },
  ]);
});

test("rejects invalid route parameters before fetching chapters or generating", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async (_url: string) =>
    Response.json(languages),
  );

  for (const path of [
    `/languages${chapterPath}/alignment`,
    `/languages/EN${chapterPath}/alignment`,
    `/languages/zzz${chapterPath}/alignment`,
    `/languages/en${chapterPath}e0/alignment`,
    "/languages/en/books/Genesis/chapters/1/alignment",
  ]) {
    assert.equal((await app.request(path, {}, env)).status, 404);
  }

  assert.deepEqual(
    upstream.mock.calls.map(({ arguments: [url] }) => url),
    ["http://localhost/languages", "http://localhost/languages"],
  );
});

test("returns the original chapter's 404 before fetching the translation", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async (url: string) =>
    url.endsWith("/languages")
      ? Response.json(languages)
      : Response.json({ error: "Chapter not found" }, { status: 404 }),
  );

  const response = await app.request(
    `/languages/en${chapterPath}/alignment`,
    {},
    env,
  );

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Chapter not found" });
  assert.equal(upstream.mock.callCount(), 2);
});

test("rejects a non-English translation without its original English context", async (t) => {
  const translationPath = `/languages/es${chapterPath}`;
  const upstream = t.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith("/languages")) return Response.json(languages);
    if (url.endsWith(translationPath))
      return Response.json({ verses: targetVerses });
    return Response.json({ language: "he", verses: originalVerses });
  });

  const response = await app.request(`${translationPath}/alignment`, {}, env);

  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), {
    error: "Chapter alignment unavailable",
  });
  assert.equal(upstream.mock.callCount(), 3);
});

test("rejects mappings with missing verses or words or invalid positions", async (t) => {
  const translationPath = `/languages/es${chapterPath}`;
  for (const verses of [
    mappings.slice(0, 1),
    [mappings[0], { ...mappings[1], verse: 2 }],
    [mappings[0], { verse: 3, mappings: [[0]] }],
    [mappings[0], { verse: 3, mappings: [[0], [2]] }],
    [mappings[0], { verse: 3, mappings: [[0], [0, 0]] }],
  ]) {
    const upstream = t.mock.method(globalThis, "fetch", async (url: string) => {
      if (url.endsWith("/languages")) return Response.json(languages);
      if (url.endsWith(translationPath))
        return Response.json({ verses: targetVerses, englishVerses });
      if (url.endsWith(chapterPath))
        return Response.json({ language: "he", verses: originalVerses });
      return completed(verses);
    });

    const response = await app.request(`${translationPath}/alignment`, {}, env);

    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), {
      error: "Chapter alignment unavailable",
    });
    upstream.mock.restore();
  }
});
