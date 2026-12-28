import assert from "node:assert/strict";
import { test } from "node:test";
import { Hono } from "hono";
import { create as createCache } from "../../src/cache/create.ts";

test("caches public GET responses by path regardless of origin, query, or headers", async () => {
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
  app.get("/items/:item", (context) => {
    calls += 1;
    return context.json({ calls }, 200, {
      "Cache-Control": "no-store",
      "Set-Cookie": "example=value",
      Vary: "Accept-Language",
      "X-Example": "value",
    });
  });

  const first = await app.request("/items/example?page=1", {
    headers: { "Cache-Control": "no-cache" },
  });
  const hit = await app.request("/items/example?page=1", {
    headers: {
      "Accept-Language": "es",
      Authorization: "Bearer example",
      Cookie: "example=other",
    },
  });
  const otherQuery = await app.request(
    "https://another.example/items/example?page=2",
  );
  const noQuery = await app.request("/items/example");
  const otherPath = await app.request("/items/other?page=1");

  assert.deepEqual(await first.json(), { calls: 1 });
  assert.deepEqual(await hit.json(), { calls: 1 });
  assert.equal(hit.headers.get("X-Example"), "value");
  assert.equal(hit.headers.get("Cache-Control"), "no-store");
  assert.equal(hit.headers.get("Set-Cookie"), "example=value");
  assert.equal(hit.headers.get("Vary"), "Accept-Language");
  assert.deepEqual(await otherQuery.json(), { calls: 1 });
  assert.deepEqual(await noQuery.json(), { calls: 1 });
  assert.deepEqual(await otherPath.json(), { calls: 2 });
  assert.deepEqual([...objects.keys()], ["/items/example", "/items/other"]);
});

test("skips non-GET requests and failed responses", async (t) => {
  const get = t.mock.fn(async () => null);
  const put = t.mock.fn(async () => {});
  const bucket = { get, put } as unknown as R2Bucket;
  const app = new Hono();
  app.use(createCache(() => bucket));
  app.get("/missing", (context) => context.text("missing", 404));
  app.post("/items", (context) => context.text("ok"));

  assert.equal((await app.request("/items", { method: "POST" })).status, 200);
  assert.equal((await app.request("/missing")).status, 404);
  assert.equal(get.mock.callCount(), 1);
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
