import assert from "node:assert/strict";
import { test } from "node:test";
import { Hono } from "hono";
import { create as createCache } from "../../src/cache/create.ts";

test("caches public GET responses under the endpoint path", async () => {
  const objects = new Map<
    string,
    { body: ArrayBuffer; customMetadata: Record<string, string> }
  >();
  const bucket = {
    async get(key: string) {
      return objects.get(key) ?? null;
    },
    async put(key: string, body: ArrayBuffer, options: R2PutOptions) {
      objects.set(key, { body, customMetadata: options.customMetadata ?? {} });
    },
  } as unknown as R2Bucket;
  const app = new Hono();
  let calls = 0;
  app.use(createCache(() => bucket));
  app.get("/items/example", (context) => {
    calls += 1;
    return context.json({ calls }, 200, { "X-Example": "value" });
  });

  const first = await app.request("/items/example?page=1");
  const hit = await app.request("/items/example?page=1");
  const otherQuery = await app.request("/items/example?page=2");

  assert.deepEqual(await first.json(), { calls: 1 });
  assert.deepEqual(await hit.json(), { calls: 1 });
  assert.equal(hit.headers.get("X-Example"), "value");
  assert.equal(hit.headers.has("Cache-Control"), false);
  assert.deepEqual(await otherQuery.json(), { calls: 2 });
  assert.equal(objects.size, 2);
  for (const key of objects.keys()) {
    assert.match(key, /^items\/example\//);
  }
});

test("skips credentialed requests, failed responses, and personalized responses", async (t) => {
  const get = t.mock.fn(async () => null);
  const put = t.mock.fn(async () => {});
  const bucket = { get, put } as unknown as R2Bucket;
  const app = new Hono();
  app.use(createCache(() => bucket));
  app.get("/public", (context) => context.text("ok"));
  app.get("/missing", (context) => context.text("missing", 404));
  app.get("/session", (context) =>
    context.text("session", 200, { "Set-Cookie": "session=value" }),
  );

  assert.equal(
    (await app.request("/public", { headers: { Cookie: "session=value" } }))
      .status,
    200,
  );
  assert.equal((await app.request("/missing")).status, 404);
  assert.equal((await app.request("/session")).status, 200);
  assert.equal(get.mock.callCount(), 2);
  assert.equal(put.mock.callCount(), 0);
});

test("serves the route response when R2 is unavailable", async () => {
  const bucket = {
    async get() {
      throw new Error("R2 unavailable");
    },
  } as unknown as R2Bucket;
  const app = new Hono();
  app.use(createCache(() => bucket));
  app.get("/items", (context) => context.text("items"));

  assert.equal(await (await app.request("/items")).text(), "items");
});
