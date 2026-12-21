# Bible API

A Hono API for Bible text and translations on Cloudflare Workers. The initial Worker serves an API information endpoint.

## Quick start

Run the local Worker with Node.js 24 or later.

```sh
npm ci
npm run dev
```

In another terminal, request the API information endpoint.

```sh
curl -i http://localhost:8787/
```

`GET /` returns `{"name":"Bible API"}`.

Run `npm run check` for Biome and TypeScript checks and `npm test` for route tests.
