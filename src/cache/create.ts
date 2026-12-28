import type { Context, Env, MiddlewareHandler } from "hono";

export function create<E extends Env>(
  bucketFor: (context: Context<E>) => R2Bucket | undefined,
): MiddlewareHandler<E> {
  return async (context, next) => {
    const request = context.req.raw;
    const bucket = bucketFor(context);
    if (!bucket || request.method !== "GET") {
      return next();
    }

    const key = new URL(request.url).pathname;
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
    if (response.status !== 200) {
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
