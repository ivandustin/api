import { Hono } from "hono";
import { get as getChapters } from "./books/chapters/get.ts";
import { get as getBooks } from "./books/get.ts";
import { get as getLanguages } from "./languages/get.ts";

const app = new Hono();

app.get("/", (context) => context.json({ name: "Bible API" }));
app.get("/languages", getLanguages);
app.get("/books", getBooks);
app.get("/books/:book/chapters/:chapter?", getChapters);

export default app;
