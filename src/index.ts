import { Hono } from "hono";

const app = new Hono();

app.get("/", (context) => {
  context.header("Cache-Control", "public, max-age=3600, s-maxage=31536000");
  return context.json({ name: "Bible API" });
});

export default app;
