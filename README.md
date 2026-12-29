# Bible API

Read the Bible in its original Hebrew or Greek, translate whole chapters,
align translated words to the original text, and look up English definitions.
The API runs on Cloudflare Workers with Hono. API clients need no key.

## Quick start

Fetch Genesis 1 in Hebrew from the public API at
[api.natureframework.com](https://api.natureframework.com).

```sh
curl -fsS https://api.natureframework.com/books/genesis/chapters/1
```

The response includes `book`, `chapter`, `language`, and numbered `verses`.
The source language is `he` for Hebrew or `grc` for Ancient Greek.

## Endpoints

All examples use GET.

### API status

```sh
curl -fsS https://api.natureframework.com/
```

Returns `{"name":"Bible API"}`.

### Books

```sh
curl -fsS https://api.natureframework.com/books
```

Lists books in dataset order, Old Testament first. Each book has a `slug`,
`name`, `testament` (`old` or `new`), and `chapterCount`.

### Chapter numbers

```sh
curl -fsS https://api.natureframework.com/books/genesis/chapters
```

Lists chapter numbers in source order.

### Original chapter

```sh
curl -fsS https://api.natureframework.com/books/genesis/chapters/1
```

Returns the original text with the dataset's chapter and verse numbering.

### Translation languages

```sh
curl -fsS https://api.natureframework.com/languages
```

Lists canonical language codes and English display names, for example
`{"code":"es","name":"Spanish"}`.

### Chapter translation

```sh
curl -fsS https://api.natureframework.com/languages/es/books/genesis/chapters/1
```

Prefix the original chapter path with `/languages/{language}`, using a code
from the language list. The response includes numbered `verses` in that language.
Translations into other languages start from English and include those English
verses in `englishVerses`.

### Word alignment

```sh
curl -fsS https://api.natureframework.com/languages/es/books/genesis/chapters/1/alignment
```

Append `/alignment` to a translation path. Each verse includes the translated
`text`, the original `sourceWords`, and translated `words` with zero-based
`sourcePositions` within the verse. Words added for grammar can have empty
positions. The response identifies the original language in `sourceLanguage`.

### Lexicon

```sh
curl -fsS https://api.natureframework.com/lexicon/%D7%91%D7%A8%D7%90
```

This example looks up `ברא`. URL-encode the exact Hebrew or Greek form as it
appears in the dataset. The entry includes the form, language, lemma, English
meanings, grammar, IPA pronunciation and tradition, etymology, and verse
references.

## Errors and caching

- **404** for unknown books, chapters, and words, or unsupported language codes.
- **502** when required data or generation is unavailable.
- **503** when the Worker is missing its generation configuration.

Successful GET and HEAD responses set a 60-second browser TTL and a one-year
Cloudflare edge TTL. The Worker also stores successful GET responses in R2 by
path. R2 objects persist until deleted or expired by a bucket lifecycle rule.

## Develop and deploy

Start the local Worker with Node.js 24 or later.

```sh
npm ci
npx wrangler dev
```

To try the local Worker, run this in a second terminal.

```sh
curl -fsS http://localhost:8787/books/genesis/chapters/1
```

For local translations, alignment, and lexicon lookups, set `OPENAI` in an
untracked `.dev.vars` file before starting the Worker.

Run the Biome and TypeScript checks and the route tests locally. Tests mock
OpenAI.

```sh
npm run check
npm test
```

Before deploying, make sure the R2 bucket named in
[wrangler.jsonc](wrangler.jsonc) exists. Local development uses local R2 storage.

```sh
npm run deploy
npx wrangler secret put OPENAI
```

The Worker defaults to `MODEL=gpt-6.2-sol` and `EFFORT=medium`.

Wrangler uploads the generated datasets as static assets. Builds reuse
`.generated/assets` when it exists. After updating either pinned dataset
revision, remove that directory before rebuilding and clear affected R2 entries.

## Data sources

- Hebrew and Greek text from [ivandustin/bible](https://github.com/ivandustin/bible).
- Language names and codes from [Google Research's LinguaMeta](https://github.com/google-research/url-nlp/blob/main/linguameta/linguameta.tsv),
  licensed under [CC BY-SA 4.0](https://github.com/google-research/url-nlp/blob/main/linguameta/LICENSE).
