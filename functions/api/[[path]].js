// Cloudflare Pages runs this for every /api/… address. The work itself is in src/worker.js.
import worker from "../../src/worker.js";

export const onRequestGet = (ctx) => worker.fetch(ctx.request, ctx.env, ctx);
