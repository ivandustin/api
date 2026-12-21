# Bible API

Build a REST API with Hono and run it on Cloudflare. Use resource-oriented GET routes for books, chapters, and verses, such as `/books/genesis/chapters/1/verses/1`.

- `GET /books` lists books in dataset order, Old Testament first. Include each book's slug, display name, testament, and chapter count.
- `GET /books/{book}/chapters` lists a book's chapter numbers in source order.
- `GET /books?language={language}` lists books with localized display names and the same slugs and order as `GET /books`.
- Use the optional `language` query parameter on book resources to select a translation using a canonical code from `GET /languages`. Without `language`, serve the original Hebrew or Greek text, as appropriate for the book. Reject empty or unsupported `language` values before generation.

## Coding style

- Use TypeScript for application and test code.
- Keep code concise and readable. Use descriptive names and straightforward control flow. Add abstractions only when they make the code easier to understand or maintain.
- Use functional programming. Prefer pure functions for data transformations, keep data immutable by default, and keep side effects at I/O boundaries.
- Put each function in its own file. Prefer a single verb for the function and filename, such as `get` in `src/books/get.ts`. Use directories for noun context and add words to the verb only when clarity requires it.
- Alias imported functions with their noun context for readability and to avoid collisions, such as `import { get as getBook } from './books/get'`.
- Use Biome for linting and automatic formatting. Format changed code and run the project's Biome checks before completing code changes.
- Write tests for new and changed behavior. Apply the same readability, linting, and formatting guidelines to test code as to application code. Run the relevant tests before completing code changes.
- Mirror the source directory hierarchy in tests. For example, test `src/books/get.ts` in `tests/books/get.test.ts`.

## Documentation

- Keep `README.md` concise and user-friendly. Briefly explain what the API does, show a copy-pasteable quick-start request, and list the endpoints with short examples. Keep examples current when routes or responses change.

## Datasets

- Fetch Bible data from [ivandustin/bible](https://github.com/ivandustin/bible) through the GitHub API.
- The Old Testament is in Hebrew under `data/old/`. The New Testament is in Greek under `data/new/`.
- Each book is a UTF-8 CSV with the columns `chapter,verse,word`. Reconstruct verses by joining words in CSV row order. Preserve the source's chapter and verse numbers, including gaps. Book filename numbers restart in each testament.
- Use [google-research/url-nlp](https://github.com/google-research/url-nlp) as the language dataset.
- Expose `GET /languages` to list the supported translation languages. Include each language's code and display name.

## Translation

- Expose `GET /books/{book}/chapters/{chapter}?language={language}` for chapter translations. For `GET /books/{book}/chapters/{chapter}/verses/{verse}?language={language}`, return the requested verse from the same full-chapter translation.
- Use the OpenAI API to translate one full chapter at a time into the requested language. The translation unit is a chapter and target language.
- Translate each chapter from the original Hebrew or Greek into English first. Reuse that English chapter as the input for every other target language.
- Read the OpenAI API key from the `OPENAI` environment variable. Configure it as a Cloudflare secret.
- Read the OpenAI model from `MODEL` and the reasoning effort from `EFFORT`. Use these environment variables for all OpenAI requests.
- Set `MODEL=gpt-6.2-sol` and `EFFORT=medium` by default.
- Always use OpenAI Structured Outputs with an explicit JSON Schema for model responses, including translations, word alignment, and lexicon entries.
- Use simple, modern words and natural phrasing in the target language. Preserve the source meaning and verse numbering.

## Word alignment

- Expose word alignment through `GET /books/{book}/chapters/{chapter}/alignment?language={language}`. Require `language` because alignment needs a target translation.
- Fetch the chapter translation from this API's translation endpoint for the requested book, chapter, and target language. Align the translated text returned by that endpoint.
- Align the final target-language text directly to the original Hebrew or Greek. For non-English alignment, include the same English chapter used to generate the translation as context, paired by verse number. For English alignment, include the English text once as the target.
- Map each translated word to its corresponding Hebrew or Greek source word or words by position within the verse. Use an empty mapping for translated words added for grammar when they have no direct source counterpart.

## Lexicon

- Expose English lexicon entries at `GET /lexicon/{word}`. Infer Hebrew or Greek from the word's script and accept only word forms attested in the corresponding original-text dataset. Return `404 Not Found` for unattested forms before making any OpenAI call.
- A lexicon entry includes the lemma (dictionary form), meanings, grammar, pronunciation, and etymology when known. Grammar gives the part of speech and applicable inflection of the attested form. Give the pronunciation of that form in IPA and identify the pronunciation tradition used.
- When generating the entry, give the model the attested word and its source language and ask for a general dictionary entry in English. Omit Bible and dataset identifiers, book names, verse references, and surrounding text from the prompt. Attach any Bible occurrence references from the dataset in application code.

## Caching

- Cache successful responses across all endpoints with Cloudflare Tiered Cache. Treat shared-cache responses as effectively permanent by setting a long `s-maxage`.
- Include `language` in the cache key for language-dependent responses so original text and each translation are cached separately.
- Set browser freshness to one hour with `Cache-Control: public, max-age=3600, s-maxage=31536000`. Configure Cloudflare Browser Cache TTL to **Respect Existing Headers**.
- Use Cloudflare's managed cache storage as the final tier. The application uses no direct R2 integration.

## Public access and rate limiting

- Launch with public access and no API keys. Use a Cloudflare WAF per-IP rate limit across public endpoints, including cache hits. Tune the limit using observed traffic.
- Validate request parameters before generation. Coalesce concurrent cache misses for the same result and enforce a shared budget across Cloudflare locations before each OpenAI call, including calls for intermediate English translations. Use a Durable Object to coordinate the budget.
- When generation exceeds the budget, return `429 Too Many Requests` with `Cache-Control: no-store` and include `Retry-After` when the retry time is known. Continue serving cached responses within the public rate limit.

## Local development

- Run the Worker and its generation-budget Durable Object locally with `npx wrangler dev`.
- Mock OpenAI in automated tests. Use a small local generation budget to verify `429` responses. For live OpenAI testing, set `OPENAI` in an untracked `.dev.vars` file.
- Verify cache headers locally. Verify Cloudflare WAF per-IP rate limiting and Tiered Cache behavior on a deployed staging hostname.
