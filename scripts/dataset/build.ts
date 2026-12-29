import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { revision } from "../../src/dataset/revision.ts";
import { index as indexDataset } from "./index.ts";
import { load as loadDataset } from "./load.ts";

const generated = ".generated";
const assets = join(generated, "assets");

if (existsSync(assets)) {
  console.log("Using existing Bible dataset assets.");
} else {
  await mkdir(generated, { recursive: true });
  const staging = await mkdtemp(join(generated, "dataset-"));

  try {
    const files = await loadDataset(revision);
    for (const [path, data] of indexDataset(files)) {
      const file = join(staging, path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, JSON.stringify(data));
    }

    await rename(staging, assets);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}
