import { Hono } from "hono";
import { get as getChapters } from "./books/chapters/get.ts";
import { get as getBooks } from "./books/get.ts";
import { get as getTranslation } from "./languages/books/chapters/get.ts";
import type { TranslationEnv } from "./languages/books/chapters/translate.ts";
import { get as getLanguages } from "./languages/get.ts";

const app = new Hono<TranslationEnv>();

app.get("/", (context) => context.json({ name: "Bible API" }));
app.get("/languages", getLanguages);
app.get("/books", getBooks);
app.get("/books/:book/chapters/:chapter?", getChapters);

app.get("/languages/:language/books/:book/chapters/:chapter", getTranslation);

export default app;
