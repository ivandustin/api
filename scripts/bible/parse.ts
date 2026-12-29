export function* parse(csv: string) {
  const [header, ...rows] = csv.trimEnd().split(/\r?\n/);
  if (header !== "chapter,verse,word" || rows.length === 0) {
    throw new Error("Invalid Bible CSV");
  }

  for (const row of rows) {
    const [chapter, verse, word, extra] = row.split(",");
    if (
      !/^[1-9]\d*$/.test(chapter) ||
      !/^[1-9]\d*$/.test(verse) ||
      !word ||
      extra !== undefined
    ) {
      throw new Error("Invalid Bible CSV row");
    }
    yield { chapter: Number(chapter), verse: Number(verse), word };
  }
}
