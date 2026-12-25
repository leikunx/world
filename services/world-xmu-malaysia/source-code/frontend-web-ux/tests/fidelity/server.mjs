import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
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

// Walk replays use a real Malaysia companion. Map and indoor captures keep
// the historical static server and its fixed sandbox entry point.
export async function serveWalkSnapshot(dist) {
  const data = await mkdtemp(join(tmpdir(), "xmum-fidelity-"));
  const child = spawn(
    "bun",
    [
      "--no-env-file",
      fileURLToPath(new URL("./walk-server.ts", import.meta.url)),
      resolve(dist),
      data,
    ],
    { stdio: ["pipe", "pipe", "inherit"] },
  );
  const closed = once(child, "close");
  let finish;
  function close() {
    if (!finish)
      finish = (async () => {
        if (!child.stdin.destroyed) child.stdin.end();
        try {
          const [code, signal] = await closed;
          if (code !== 0) throw new Error("Local companion exited: " + (signal ?? code));
        } finally {
          await rm(data, { recursive: true, force: true });
        }
      })();
    return finish;
  }
  let timeout;
  try {
    const origin = await Promise.race([
      once(createInterface({ input: child.stdout }), "line").then(([line]) => line),
      closed.then(() => {
        throw new Error("Local companion exited before startup");
      }),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error("Local companion startup timeout")), 45000);
      }),
    ]);
    const url = new URL(origin);
    if (url.hostname !== "127.0.0.1" || url.protocol !== "http:" || url.origin !== origin)
      throw new Error("Expected a loopback companion");
    const response = await fetch(origin + "/api/campus/health", {
      signal: AbortSignal.timeout(15000),
    });
    const health = await response.json();
    if (!response.ok || health.status !== "ok" || health.campus !== "malaysia")
      throw new Error("Local companion health failed");
    return { server: { close }, origin };
  } catch (error) {
    await close();
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
