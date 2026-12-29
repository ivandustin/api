import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, URL } from "node:url";

test("skips the dataset build when the assets directory exists", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "bible-api-build-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  await mkdir(join(cwd, ".generated/assets"), { recursive: true });

  const script = fileURLToPath(
    new URL("../../../scripts/dataset/build.ts", import.meta.url),
  );
  const offline =
    "data:text/javascript,globalThis.fetch=()=>{throw new Error('Unexpected fetch')}";
  const output = execFileSync(process.execPath, ["--import", offline, script], {
    cwd,
    encoding: "utf-8",
  });

  assert.match(output, /Using existing Bible dataset assets/);
});
