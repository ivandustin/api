import { githubHeaders, repository } from "./path.ts";
import { unpack as unpackBooks } from "./unpack.ts";

export async function load() {
  const response = await fetch(`${repository}/tarball`, {
    headers: githubHeaders,
  });
  if (!response.ok || !response.body) {
    throw new Error(`Bible archive returned HTTP ${response.status}`);
  }

  const tar = response.body.pipeThrough(new DecompressionStream("gzip"));
  return unpackBooks(new Uint8Array(await new Response(tar).arrayBuffer()));
}
