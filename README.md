# Bible API

A Hono API on Cloudflare Workers for original Hebrew and Greek Bible text, chapter translations, word alignments, and English lexicon entries.

## Quick start

Run the local Worker with Node.js 24 or later.

```sh
npm ci
npm run dev
```

In another terminal, fetch Genesis chapter 1.

```sh
curl -fsS http://localhost:8787/books/genesis/chapters/1
```

To try translations, alignment, and lexicon entries locally, set `OPENAI` in an untracked `.dev.vars` file before starting the Worker.

Wrangler uses local R2 storage during development. Before deploying, create the configured cache bucket with `npx wrangler r2 bucket create bible-api-cache` if it doesn't already exist. Public GET responses with status 200 are cached by endpoint path, ignoring query strings and headers. Cached objects stay in R2 until deleted or expired by a bucket lifecycle rule.

## Endpoints

- `GET /` returns `{"name":"Bible API"}`.
- `GET /books` lists books in source order with their slug, display name, testament (`old` or `new`), and chapter count.
- `GET /books/genesis/chapters` lists chapter numbers in source order, such as `[1, 2, 3, …]`.
- `GET /books/genesis/chapters/1` returns the book slug, chapter number, source language (`he` or `grc`), and numbered verses with their original text.
- `GET /languages` returns an array of canonical language codes and English display names, such as `{"code":"en","name":"English"}`.
- `GET /languages/es/books/genesis/chapters/1` returns numbered verses translated into Spanish. Choose a canonical code from `GET /languages`. Non-English responses include the English source in `englishVerses`.
- `GET /languages/es/books/genesis/chapters/1/alignment` aligns Spanish words directly to the original Hebrew. Each verse contains the translated `text`, the original `sourceWords`, and translated `words` with their zero-based `sourcePositions`. A word added for grammar can have `"sourcePositions":[]`. The response also includes `sourceLanguage` (`he` or `grc`).
- `GET /lexicon/%D7%91%D7%A8%D7%90` looks up `ברא` and returns its exact form, language (`he` or `grc`), lemma, English meanings, grammar, IPA pronunciation and tradition, etymology, and verse references. Use a URL-encoded form with the dataset's spelling and case. Unattested forms return HTTP 404.

On a cache miss, book, chapter, and lexicon routes use the latest default-branch data from the [Bible source dataset](https://github.com/ivandustin/bible). Unknown books and chapters return HTTP 404. Failed dataset requests return HTTP 502. [Google Research’s LinguaMeta dataset](https://github.com/google-research/url-nlp/blob/main/linguameta/linguameta.tsv) is licensed under [CC BY-SA 4.0](https://github.com/google-research/url-nlp/blob/main/linguameta/LICENSE).

Run `npm run check` for Biome and TypeScript checks and `npm test` for route tests.
