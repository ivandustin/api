export async function resolve(
  origin: string,
  { language, book, chapter }: Record<string, string>,
) {
  if (!language) {
    return { error: "Language not found" } as const;
  }
  if (!book || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(book)) {
    return { error: "Book not found" } as const;
  }
  if (
    !chapter ||
    !/^[1-9]\d*$/.test(chapter) ||
    !Number.isSafeInteger(Number(chapter))
  ) {
    return { error: "Chapter not found" } as const;
  }

  const response = await fetch(`${origin}/languages`);
  if (!response.ok) {
    throw new Error("Language list unavailable");
  }
  const languages = await response.json<{ code: string; name: string }[]>();
  const target = languages.find(({ code }) => code === language);
  if (!target) {
    return { error: "Language not found" } as const;
  }

  return {
    target,
    book,
    chapter: Number(chapter),
    path: `/books/${book}/chapters/${chapter}`,
  };
}
