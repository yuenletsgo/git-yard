// /embed/<source>/<user>?options → the card, as a page for an <iframe>
// /api/<source>/<user>?period=   → the same data as JSON
import { load, NotFound } from "./sources.js";
import { parseOptions, renderPage, USERNAME } from "../public/card.js";

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const [, kind, source, user] = url.pathname.match(/^\/(api|embed)\/(github|gitlab)\/([^/]+)\/?$/) ?? [];
    if (!kind) return new Response("Not found", { status: 404 });

    const options = parseOptions(url.searchParams);
    const year = source === "github" ? Number(options.period) || null : null;
    let data = null, error = null, status = 200;
    try {
      if (!USERNAME[source].test(user)) throw new NotFound("That isn't a valid username");
      data = await load(source, user, year, env);
    } catch (e) {
      if (!(e instanceof NotFound)) console.error(e);
      [status, error] = e instanceof NotFound ? [404, e.message] : [502, "Couldn't load this profile. Try again in a minute."];
    }

    // Search engines should list the site itself, not every card and data address.
    const headers = { "X-Robots-Tag": "noindex", "Cache-Control": error ? "no-store" : `public, max-age=${data.partial ? 60 : 3600}` };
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
