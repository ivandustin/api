import { Hono } from "hono";
import { get as getLanguages } from "./languages/get.ts";

const app = new Hono();

app.get("/", (context) => context.json({ name: "Bible API" }));
app.get("/languages", getLanguages);

export default app;
