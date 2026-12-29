export function parse(tsv: string) {
  const [header, ...rows] = tsv.trimEnd().split(/\r?\n/);
  const columns = header.split("\t");
  const codeColumn = columns.indexOf("bcp_47_code");
  const nameColumn = columns.indexOf("english_name");

  if (codeColumn === -1 || nameColumn === -1 || rows.length === 0) {
    throw new Error("Invalid LinguaMeta dataset");
  }

  return rows.map((row) => {
    const fields = row.split("\t");
    const code = fields[codeColumn];
    const name = fields[nameColumn];

    if (!code?.trim() || !name?.trim()) {
      throw new Error("Incomplete LinguaMeta language");
    }

    return { code, name };
  });
}
