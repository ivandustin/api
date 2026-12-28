import type { MiddlewareHandler } from "hono";

export const control: MiddlewareHandler = async (context, next) => {
  await next();

  const method = context.req.method;
  if (context.res.status === 200 && (method === "GET" || method === "HEAD")) {
    context.header("Cache-Control", "public, max-age=60, s-maxage=31536000");
  }
};
