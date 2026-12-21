export function segment(language: string) {
  try {
    return new Intl.Segmenter(language, { granularity: "word" });
  } catch (error) {
    if (!(error instanceof RangeError)) {
      throw error;
    }
    return new Intl.Segmenter(undefined, { granularity: "word" });
  }
}
