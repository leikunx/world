import { createServer } from "node:http";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
export async function serveSnapshot(dist) {
  const types = {
    js: "text/javascript",
    json: "application/json",
    css: "text/css",
    svg: "image/svg+xml",
    html: "text/html",
    png: "image/png",
    webp: "image/webp",
    woff2: "font/woff2",
  };
  // Serve an immutable snapshot of the public client. No login, writes or analytics leave loopback.
  const server = createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, "http://localhost");
      if (pathname.startsWith("/api/")) {
        res.writeHead(204).end();
        return;
      }
      const path =
        pathname === "/"
          ? "index.html"
          : pathname === "/sky-view"
            ? "sandbox.html"
            : pathname.slice(1);
      if (path.startsWith(".") || path.split("/").includes("..")) throw Error();
      const buf = await readFile(join(dist, path));
      res.writeHead(200, {
        "Content-Type": types[path.split(".").at(-1)] ?? "application/octet-stream",
        "Content-Length": buf.byteLength,
      });
      res.end(buf);
    } catch {
      res.writeHead(404).end();
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  return { server, origin };
}
