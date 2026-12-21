# Bible API

A Hono API for Bible text and translations on Cloudflare Workers.

## Quick start

Run the local Worker with Node.js 24 or later.

```sh
npm ci
npm run dev
```

In another terminal, list the available translation language codes.

```sh
curl -fsS http://localhost:8787/languages
```

## Endpoints

- `GET /` returns `{"name":"Bible API"}`.
- `GET /languages` returns an array of canonical language codes and English display names, such as `{"code":"en","name":"English"}`.

Each request fetches the current catalog from GitHub. The API returns HTTP 502 if it cannot load the dataset. [Google Research’s LinguaMeta dataset](https://github.com/google-research/url-nlp/blob/main/linguameta/linguameta.tsv) is licensed under [CC BY-SA 4.0](https://github.com/google-research/url-nlp/blob/main/linguameta/LICENSE).

Run `npm run check` for Biome and TypeScript checks and `npm test` for route tests.
