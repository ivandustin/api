import { index as indexDataset } from "../../scripts/dataset/index.ts";

export function assets(entries: readonly (readonly [string, string])[]) {
  const encoder = new TextEncoder();
  const files = new Map(
    entries.map(([path, rows]) => [
      `data/${path}.csv`,
      encoder.encode(`chapter,verse,word\n${rows}`),
    ]),
  );
  const contents = new Map<string, unknown>(indexDataset(files));

  return {
    fetch: async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : input);
      const data = contents.get(url.pathname.slice(1));
      return data === undefined
        ? new Response(null, { status: 404 })
        : Response.json(data);
    },
  };
}
