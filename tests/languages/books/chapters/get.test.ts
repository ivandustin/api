import assert from "node:assert/strict";
import { test } from "node:test";
import app from "../../../../src/index.ts";

const env = { OPENAI: "test-key", MODEL: "test-model", EFFORT: "low" };
const chapterPath = "/books/genesis/chapters/1";
const languages = [
  { code: "en", name: "English" },
  { code: "es", name: "Spanish" },
];
const originalVerses = [
  { verse: 1, text: "בראשית ברא" },
  { verse: 3, text: "יהי אור" },
];
const englishVerses = [
  { verse: 1, text: "In the beginning, God created." },
  { verse: 3, text: "Let there be light." },
];
const spanishVerses = [
  { verse: 1, text: "En el principio, Dios creó." },
  { verse: 3, text: "Que haya luz." },
];
const openAIUrl = "https://api.openai.com/v1/responses";

function completed(verses: typeof englishVerses) {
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

test("translates an entire original chapter into English with Structured Outputs", async (t) => {
  const upstream = t.mock.method(
    globalThis,
    "fetch",
    async (url: string, _options?: RequestInit) => {
      if (url.endsWith("/languages")) return Response.json(languages);
      if (url.endsWith(chapterPath)) {
        return Response.json({ language: "he", verses: originalVerses });
      }
      return completed(englishVerses);
    },
  );

  const response = await app.request(`/languages/en${chapterPath}`, {}, env);

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), null);
  assert.deepEqual(await response.json(), {
    book: "genesis",
    chapter: 1,
    language: "en",
    verses: englishVerses,
  });
  assert.deepEqual(
    upstream.mock.calls.map(({ arguments: [url] }) => url),
    [`http://localhost/languages`, `http://localhost${chapterPath}`, openAIUrl],
  );
  const [, options] = upstream.mock.calls[2].arguments;
  assert.equal(options?.method, "POST");
  assert.equal(
    new Headers(options?.headers).get("Authorization"),
    "Bearer test-key",
  );
  for (const {
    arguments: [, request],
  } of upstream.mock.calls) {
    assert.equal(new Headers(request?.headers).get("Cache-Control"), null);
  }
  const body = JSON.parse(String(options?.body));
  assert.equal(body.model, env.MODEL);
  assert.deepEqual(body.reasoning, { effort: env.EFFORT });
  assert.equal(body.text.format.type, "json_schema");
  assert.equal(body.text.format.strict, true);
  assert.deepEqual(body.text.format.schema.required, ["verses"]);
  assert.match(body.instructions, /from Hebrew into English/);
  assert.deepEqual(JSON.parse(body.input), originalVerses);
});

test("uses the English translation endpoint as the source for another language", async (t) => {
  const upstream = t.mock.method(
    globalThis,
    "fetch",
    async (url: string, _options?: RequestInit) => {
      if (url.endsWith("/languages")) return Response.json(languages);
      if (url.endsWith(`/languages/en${chapterPath}`)) {
        return Response.json({ language: "en", verses: englishVerses });
      }
      return completed(spanishVerses);
    },
  );

  const response = await app.request(`/languages/es${chapterPath}`, {}, env);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    book: "genesis",
    chapter: 1,
    language: "es",
    verses: spanishVerses,
    englishVerses,
  });
  assert.deepEqual(
    upstream.mock.calls.map(({ arguments: [url] }) => url),
    [
      "http://localhost/languages",
      `http://localhost/languages/en${chapterPath}`,
      openAIUrl,
    ],
  );
  const body = JSON.parse(String(upstream.mock.calls[2].arguments[1]?.body));
  assert.match(body.instructions, /from English into Spanish/);
  assert.deepEqual(JSON.parse(body.input), englishVerses);
});

test("rejects missing or unsupported languages and malformed chapter numbers before generation", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async (_url: string) =>
    Response.json(languages),
  );

  for (const path of [
    `/languages${chapterPath}`,
    `/languages/EN${chapterPath}`,
    `/languages/zzz${chapterPath}`,
    `/languages/en${chapterPath}e0`,
  ]) {
    assert.equal((await app.request(path, {}, env)).status, 404);
  }

  assert.deepEqual(
    upstream.mock.calls.map(({ arguments: [url] }) => url),
    ["http://localhost/languages", "http://localhost/languages"],
  );
});

test("returns the source chapter's 404 before generation", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async (url: string) =>
    url.endsWith("/languages")
      ? Response.json(languages)
      : Response.json({ error: "Chapter not found" }, { status: 404 }),
  );

  const response = await app.request(`/languages/en${chapterPath}`, {}, env);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Chapter not found" });
  assert.equal(upstream.mock.callCount(), 2);
});

test("rejects translations that change or omit source verse numbers", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith("/languages")) return Response.json(languages);
    if (url.endsWith(chapterPath)) {
      return Response.json({ language: "he", verses: originalVerses });
    }
    return completed([englishVerses[0], { ...englishVerses[1], verse: 2 }]);
  });

  const response = await app.request(`/languages/en${chapterPath}`, {}, env);
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), {
    error: "Chapter translation unavailable",
  });
});
