import { Hono } from "hono";
import { get as getChapters } from "./books/chapters/get.ts";
import { get as getBooks } from "./books/get.ts";
import { control as controlCache } from "./cache/control.ts";
import { create as createCache } from "./cache/create.ts";
import type { DatasetEnv } from "./dataset/read.ts";
import { get as getAlignment } from "./languages/books/chapters/alignment/get.ts";
import { get as getTranslation } from "./languages/books/chapters/get.ts";
import { get as getLanguages } from "./languages/get.ts";
import { get as getLexicon } from "./lexicon/get.ts";
import type { OpenAIEnv } from "./openai/generate.ts";

type WorkerEnv = OpenAIEnv &
  DatasetEnv & {
    Bindings: { CACHE?: R2Bucket };
  };

const app = new Hono<WorkerEnv>();

app.use(controlCache);
app.use(createCache<WorkerEnv>((context) => context.env?.CACHE));

app.get("/", (context) => context.json({ name: "Bible API" }));
app.get("/languages", getLanguages);
app.get("/books", getBooks);
app.get("/books/:book/chapters/:chapter?", getChapters);
app.get("/lexicon/:word", getLexicon);

app.get("/languages/:language/books/:book/chapters/:chapter", getTranslation);

app.get(
  "/languages/:language/books/:book/chapters/:chapter/alignment",
  getAlignment,
);

export default app;
