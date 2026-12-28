import type { Context, Env, MiddlewareHandler } from "hono";

export function create<E extends Env>(
  bucketFor: (context: Context<E>) => R2Bucket | undefined,
): MiddlewareHandler<E> {
  return async (context, next) => {
    const request = context.req.raw;
    const bucket = bucketFor(context);
    if (
      !bucket ||
      request.method !== "GET" ||
      [
        "authorization",
        "cookie",
        "cache-control",
        "range",
        "if-match",
        "if-none-match",
        "if-modified-since",
        "if-unmodified-since",
      ].some((header) => request.headers.has(header))
    ) {
      return next();
    }

    const url = new URL(request.url);
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(url.href),
    );
    const hash = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    const prefix = url.pathname === "/" ? "" : `${url.pathname.slice(1)}/`;
    const key = `${prefix}v1-${hash}`;
    if (key.length > 1024) {
      return next();
    }

    try {
      const cached = await bucket.get(key);
      const headers = cached?.customMetadata?.headers;
      if (cached && headers) {
        return new Response(cached.body, { headers: JSON.parse(headers) });
      }
    } catch {
      return next();
    }

    await next();
    const response = context.res;
    if (
      response.status !== 200 ||
      ["cache-control", "set-cookie", "vary"].some((header) =>
        response.headers.has(header),
      )
    ) {
      return;
    }

    try {
      await bucket.put(key, await response.clone().arrayBuffer(), {
        customMetadata: { headers: JSON.stringify([...response.headers]) },
      });
    } catch {
      // A failed cache write leaves the route response available.
    }
  };
}
