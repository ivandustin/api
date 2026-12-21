import { bookPath, githubHeaders, repository } from "../path.ts";

export async function find(slug: string) {
  const response = await fetch(`${repository}/git/trees/HEAD?recursive=1`, {
    headers: githubHeaders,
  });
  if (!response.ok) {
    throw new Error(`Bible tree returned HTTP ${response.status}`);
  }

  const { tree, truncated } = await response.json<{
    tree: { path: string; type: string }[];
    truncated: boolean;
  }>();
  if (!Array.isArray(tree) || truncated) {
    throw new Error("Incomplete Bible tree");
  }

  return tree.find(
    ({ path, type }) => type === "blob" && bookPath.exec(path)?.[3] === slug,
  )?.path;
}
