import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, URL } from "node:url";
import { revision as bibleRevision } from "../../../scripts/bible/revision.ts";
import { revision as languageRevision } from "../../../scripts/languages/revision.ts";

const script = fileURLToPath(
  new URL("../../../scripts/dataset/build.ts", import.meta.url),
);

test("skips the dataset build when the assets directory exists", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "bible-api-build-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  await mkdir(join(cwd, ".generated/assets"), { recursive: true });

  const offline =
    "data:text/javascript,globalThis.fetch=()=>{throw new Error('Unexpected fetch')}";
  const output = execFileSync(process.execPath, ["--import", offline, script], {
    cwd,
    encoding: "utf-8",
  });

  assert.match(output, /Using existing dataset assets/);
});

test("builds with the pinned Bible and LinguaMeta revisions", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "bible-api-build-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const intercept = `data:text/javascript,${encodeURIComponent(
    'globalThis.fetch = (url) => { console.log(url); throw Error("Mock upstream failure"); }',
  )}`;

  const result = spawnSync(process.execPath, ["--import", intercept, script], {
    cwd,
    encoding: "utf-8",
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /Mock upstream failure/);
  assert.deepEqual(result.stdout.trim().split("\n"), [
    `https://api.github.com/repos/ivandustin/bible/tarball/${bibleRevision}`,
    `https://raw.githubusercontent.com/google-research/url-nlp/${languageRevision}/linguameta/linguameta.tsv`,
  ]);
});
