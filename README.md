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

## Deploy

Run `npm run deploy` after setting the Worker secret with `npx wrangler secret put OPENAI` (or set the secret after the first deploy). Wrangler builds and uploads the generated datasets as Worker static assets. Local development and deploys reuse `.generated/assets` whenever that directory exists.

The build uses the pinned [Bible revision](scripts/bible/revision.ts) and [LinguaMeta revision](scripts/languages/revision.ts) to generate the book catalog, chapters, word index, and language catalog in the ignored `.generated/assets` directory. Delete `.generated/assets` before upgrading from a build without the language catalog or after changing either revision, then redeploy.

Wrangler uses local R2 storage during development. Before deploying, create the configured cache bucket with `npx wrangler r2 bucket create 88487fab-60c5-4a06-8efd-ce8f15ad719a` if it doesn't already exist. R2 caches successful public GET responses by endpoint path, ignoring query strings and headers. Cached objects stay in R2 until deleted or expired by a bucket lifecycle rule. Clear affected R2 entries when refreshing either dataset so requests use the updated data.

Successful GET and HEAD responses use `Cache-Control: public, max-age=60, s-maxage=31536000` for a 60-second browser TTL and a one-year shared-cache TTL. Responses without a cache policy follow [Cloudflare's default TTLs](https://developers.cloudflare.com/workers/cache/configuration/#response-headers). On an edge cache miss, the Worker still checks R2 for GET requests.

## Endpoints

`GET /` returns `{"name":"Bible API"}`.

### Books and chapters

- `GET /books`

  Lists books in source order with their slug, display name, testament (`old` or `new`), and chapter count.
- `GET /books/genesis/chapters`

  Lists chapter numbers in source order, such as `[1, 2, 3, …]`.
- `GET /books/genesis/chapters/1`

  Returns the book slug, chapter number, source language (`he` or `grc`), and numbered verses with their original text.

### Languages, translations, and alignment

- `GET /languages`

  Lists canonical language codes and English display names, such as `{"code":"en","name":"English"}`.
- `GET /languages/es/books/genesis/chapters/1`

  Returns numbered verses translated into Spanish. Choose a canonical code from `GET /languages`. Non-English responses include the English source in `englishVerses`.
- `GET /languages/es/books/genesis/chapters/1/alignment`

  Aligns Spanish words directly to the original Hebrew. Each verse includes the translated `text`, the original `sourceWords`, and translated `words` with zero-based `sourcePositions`. Words added for grammar can have empty `sourcePositions`. The response also includes `sourceLanguage` (`he` or `grc`).

### Lexicon

- `GET /lexicon/%D7%91%D7%A8%D7%90`

  Looks up `ברא` and returns its exact form, language (`he` or `grc`), lemma, English meanings, grammar, IPA pronunciation and tradition, etymology, and verse references. Use a URL-encoded form with the dataset's spelling and case. Unattested forms return HTTP 404.

### Data sources and errors

Book, chapter, and lexicon routes read the deployed snapshot of the [Bible source dataset](https://github.com/ivandustin/bible). Unknown books, chapters, and unattested words return HTTP 404. Dataset read failures return HTTP 502. `GET /languages` reads the deployed catalog from [Google Research’s LinguaMeta dataset](https://github.com/google-research/url-nlp/blob/main/linguameta/linguameta.tsv), licensed under [CC BY-SA 4.0](https://github.com/google-research/url-nlp/blob/main/linguameta/LICENSE).

Run `npm run check` for Biome and TypeScript checks and `npm test` for route tests.
