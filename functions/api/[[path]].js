// Cloudflare Pages serves /api/… from here.
import worker from "../../src/worker.js";

export const onRequestGet = (ctx) => worker.fetch(ctx.request, ctx.env, ctx);
