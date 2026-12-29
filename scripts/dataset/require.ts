export function requireRevision(
  revisions: Record<string, string | undefined>,
  name: string,
) {
  const revision = revisions[name];
  if (!revision || !/^[a-f0-9]{40}$/i.test(revision)) {
    throw new Error(`${name} must be a full Git commit SHA`);
  }

  return revision;
}
