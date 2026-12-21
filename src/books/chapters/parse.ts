export function parse(csv: string) {
  const [header, ...rows] = csv.trimEnd().split(/\r?\n/);
  if (header !== "chapter,verse,word" || rows.length === 0) {
    throw new Error("Invalid Bible CSV");
  }

  const chapters = new Map<number, Map<number, string[]>>();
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

    const chapterNumber = Number(chapter);
    const verseNumber = Number(verse);
    let verses = chapters.get(chapterNumber);
    if (!verses) {
      verses = new Map();
      chapters.set(chapterNumber, verses);
    }

    const words = verses.get(verseNumber);
    if (words) {
      words.push(word);
    } else {
      verses.set(verseNumber, [word]);
    }
  }

  return chapters;
}
