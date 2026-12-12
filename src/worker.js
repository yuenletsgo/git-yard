// /embed/<source>/<user>?options → the card, as a page to put in an <iframe>
// /api/<source>/<user>?period=   → the same data as JSON, for the configurator
import { load, NotFound } from "./sources.js";
import { parseOptions, renderPage, USERNAME } from "../public/card.js";

/** One profile's data, kept for an hour so a popular card doesn't ask GitHub on every view. */
async function cached(source, user, year, env, ctx) {
  // Only exists on Cloudflare. Works on *.pages.dev and on custom domains.
  const store = globalThis.caches?.default;
  const key = `https://git-yard.cache/${source}/${user.toLowerCase()}/${year ?? "last"}`;
  const hit = await store?.match(key);
  if (hit) return hit.json();
  const data = await load(source, user, year, env);
  if (store && !data.partial) ctx.waitUntil(store.put(key, Response.json(data, { headers: { "Cache-Control": "max-age=3600" } })));
  return data;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const [, kind, source, user] = url.pathname.match(/^\/(api|embed)\/(github|gitlab)\/([^/]+)\/?$/) ?? [];
    if (!kind) return new Response("Not found", { status: 404 });

    const options = parseOptions(url.searchParams);
    const year = source === "github" ? Number(options.period) || null : null; // GitLab only has the last 12 months
    let data = null, error = null, status = 200;
    try {
      if (!USERNAME[source].test(user)) throw new NotFound("That isn't a valid username");
      data = await cached(source, user, year, env, ctx);
    } catch (e) {
      if (!(e instanceof NotFound)) console.error(e);
      [status, error] = e instanceof NotFound ? [404, e.message] : [502, "Couldn't load this profile. Try again in a minute."];
    }

    const headers = { "Cache-Control": error ? "no-store" : `public, max-age=${data.partial ? 60 : 3600}` };
    if (kind === "api") return Response.json(error ? { error } : data, { status, headers });
    return new Response(renderPage(data, options, error), {
      status,
      headers: {
        ...headers,
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy":
          "default-src 'none'; img-src https:; style-src 'unsafe-inline'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors *",
      },
    });
  },
};
