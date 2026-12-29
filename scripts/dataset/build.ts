import { existsSync } from "node:fs";
import {
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { dirname, join } from "node:path";
import { URL } from "node:url";
import { parseEnv } from "node:util";
import { load as loadLanguages } from "../languages/load.ts";
import { index as indexDataset } from "./index.ts";
import { load as loadDataset } from "./load.ts";
import { requireRevision } from "./require.ts";

const generated = ".generated";
const assets = join(generated, "assets");

if (existsSync(assets)) {
  console.log("Using existing dataset assets.");
} else {
  const revisionFile = new URL("../../revisions.env", import.meta.url);
  const revisions = parseEnv(await readFile(revisionFile, "utf-8"));
  const bibleRevision = requireRevision(revisions, "BIBLE");
  const languageRevision = requireRevision(revisions, "LINGUAMETA");
  await mkdir(generated, { recursive: true });
  const staging = await mkdtemp(join(generated, "dataset-"));

  try {
    const [files, languages] = await Promise.all([
      loadDataset(bibleRevision),
      loadLanguages(languageRevision),
    ]);
    for (const [path, data] of indexDataset(files)) {
      const file = join(staging, path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, JSON.stringify(data));
    }

    await writeFile(
      join(staging, "dataset/languages.json"),
      JSON.stringify(languages),
    );
    await rename(staging, assets);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}
