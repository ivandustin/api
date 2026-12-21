import { Hono } from "hono";

const app = new Hono();

app.get("/", (context) => context.json({ name: "Bible API" }));

export default app;
