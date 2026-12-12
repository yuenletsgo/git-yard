// Local server: the same worker that runs on Cloudflare, plus the files in public/.
import worker from "./src/worker.js";

const server = Bun.serve({
  port: 5185,
  hostname: "localhost",
  async fetch(req) {
    const { pathname } = new URL(req.url);
    const file = Bun.file(`${import.meta.dir}/public${pathname === "/" ? "/index.html" : pathname}`);
    return (await file.exists()) ? new Response(file) : worker.fetch(req, process.env);
  },
});
console.log(`git-embed on ${server.url}`);
