// Compare two built clients on the same local backend with real HTTP caches.
import { createApp } from "../../../backend-service/index";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";

const args = process.argv.slice(2);
if (args.length !== 3 || !process.env.WORLD_XMU_DATA_DIRECTORY)
  throw Error(
    "Set WORLD_XMU_DATA_DIRECTORY and supply <new folder> <baseline client> <candidate client>",
  );
const [out, ...clients] = args.map((path) => resolve(path));
if (!out) throw Error("Missing results directory");
await mkdir(out);
const servers: ReturnType<typeof Bun.serve>[] = [];
const origins: string[] = [];
const digest = (data: Buffer) => createHash("sha256").update(data).digest("hex");
try {
  for (const [i, client] of clients.entries()) {
    const hash = Object.fromEntries(
      await Promise.all(
        ["index.html", "whitebox.html", "sandbox.html"].map(async (name) => [
          name,
          digest(await readFile(join(client, name))),
        ]),
      ),
    );
    const app = await createApp(client, undefined, join(out, "isolated-" + i));
    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: (req) => {
        if (req.method !== "GET") return new Response(null, { status: 405 });
        if (new URL(req.url).pathname === "/runtime-cover") {
          return new Response(
            '<!doctype html><link rel="icon" href="data:,"><title>Pause</title>',
            { headers: { "content-type": "text/html" } },
          );
        }
        return app(req);
      },
    });
    servers.push(server);
    origins.push(server.url.origin);
    await writeFile(join(out, "hashes-" + i + ".json"), JSON.stringify(hash, null, 2) + "\n");
  }
  const runner = Bun.spawn(
    ["node", join(import.meta.dir, "runtime-browser.mjs"), out, ...origins],
    { stdout: "inherit", stderr: "inherit" },
  );
  const stop = () => runner.kill("SIGTERM");
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  const code = await runner.exited;
  if (code !== 0) throw Error("Runtime review failed, see captured samples: " + code);
} finally {
  for (const server of servers) server.stop(true);
}
