export type DatasetEnv = {
  Bindings: { ASSETS?: Pick<Fetcher, "fetch"> };
};

export async function read<T>(
  assets: DatasetEnv["Bindings"]["ASSETS"],
  origin: string,
  path: string,
): Promise<T | undefined> {
  if (!assets) {
    throw new Error("Bible dataset assets are not configured");
  }

  const response = await assets.fetch(new URL(path, origin));
  if (response.status === 404) {
    return undefined;
  }
  if (!response.ok) {
    throw new Error(`Bible dataset asset returned HTTP ${response.status}`);
  }

  return response.json<T>();
}
