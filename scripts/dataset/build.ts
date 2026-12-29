import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { index as indexBible } from "../bible/index.ts";
import { load as loadBible } from "../bible/load.ts";
import { revision as bibleRevision } from "../bible/revision.ts";
import { load as loadLanguages } from "../languages/load.ts";
import { revision as languageRevision } from "../languages/revision.ts";

const generated = ".generated";
const assets = join(generated, "assets");

if (existsSync(assets)) {
  console.log("Using existing dataset assets.");
} else {
  await mkdir(generated, { recursive: true });
  const staging = await mkdtemp(join(generated, "dataset-"));

  try {
    const [files, languages] = await Promise.all([
      loadBible(bibleRevision),
      loadLanguages(languageRevision),
    ]);
    for (const [path, data] of indexBible(files)) {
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
