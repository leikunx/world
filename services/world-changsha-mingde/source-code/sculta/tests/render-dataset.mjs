// Invoked from the service. Temporary frames, differences and timings stay outside test/dataset.
import { createServer } from "vite";
import { loadSculta } from "sculta-3d";
import { join, resolve, relative, isAbsolute } from "node:path";
import { mkdirSync, existsSync, readdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { inspectWalkingViews } from "./walk-coverage.mjs";

const root = resolve(import.meta.dir, "../../..");
const base = join(root, "test/dataset");
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const [, , input, target, subset] = process.argv;
const matches = subset?.split(",");
const port = Number(process.env.MINGDE_REVIEW_PORT ?? "55736");
const origin = "http://127.0.0.1:" + port;
const allowed = join(root, "not-code/runtime");
if (!target || !["cad", "game", "walk"].includes(input))
  throw Error(
    "bun source-code/sculta/tests/render-dataset.mjs cad|game|walk <new-output-dir> [001,007,...]",
  );
const dir = resolve(target);
const within = (p, d) => {
  const name = relative(p, d);
  return name !== "" && !name.startsWith("..") && !isAbsolute(name);
};
if ((!within(allowed, dir) && !within(resolve(root, "../../.codex/goals"), dir)) || existsSync(dir))
  throw Error("Use a new private directory under not-code/runtime/ or the workspace goal folder");
const names = json(join(root, "test/模型索引.json")).地点;
const pending = new Set();
const places = names
  .filter((p) => !matches || matches.includes(p.编号))
  .map(({ 目录 }) => {
    const p = join(base, 目录);
    const { 编号, 名称, 取景 } = json(join(p, "地点.json"));
    const views = join(p, "02-标准视图");
    const 机位 = readdirSync(views, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort()
      .map((v) => {
        const id = v.split("-")[0];
        if (!/^\d{2}$/.test(id) || pending.has(编号 + "-" + id)) throw Error("Bad camera id");
        const camera = json(join(views, v, "相机参数.json"));
        if (input === "walk" && camera.投影 !== "透视") return;
        pending.add(编号 + "-" + id);
        return { id, ...camera };
      })
      .filter(Boolean);
    return { 编号, 名称, 取景, 机位 };
  });
if (!pending.size) throw Error("No views");
const count = pending.size;
mkdirSync(dir, { recursive: true });
const data = new Map();
const sha = (buffer) => createHash("sha256").update(buffer).digest("hex");
const sources = {};
if (input === "cad") {
  const engine = await loadSculta();
  for (const [id, file] of [
    ["detailed", "明德-总图-v1"],
    ["interiors", "明德-公共空间-v1"],
    ["fixtures", "明德-边界与校门-v1"],
    ["supplement", "明德-文化景观-v3"],
  ]) {
    const bytes = readFileSync(join(root, "not-code/resources", file + ".sculta.gz"));
    const session = engine.createSession();
    try {
      const result = session.eval(gunzipSync(bytes).toString("utf8"), { strict: true, unit: "m" });
      if (!result.ok || result.boolean_approximate) throw Error(result.text);
      const glb = Buffer.from(session.exportSceneBytes("glb"));
      data.set("/review/" + id + ".glb", glb);
      sources[file] = { gzip: sha(bytes), glb: sha(glb) };
      console.log(id, glb.length, sources[file].glb);
    } finally {
      session.free();
    }
  }
}
const edition = input === "cad" ? "cad" : (process.env.MINGDE_EDITION ?? "photo");
if (!["cad", "plan", "photo"].includes(edition)) throw Error("Unknown edition");
const start = "/review/start" + (edition === "plan" ? "?edition=plan" : "");
const result = { input, edition, sources, frames: {} };
const head =
  "<!doctype html><meta charset=utf-8><title>明德中学 · 多机位复测</title>" +
  '<link rel="icon" href="data:,"><style>body{background:#eeeae4;color:#332a21;font:18px system-ui}canvas{display:block;max-height:82vh;max-width:94vw;margin:auto}</style>' +
  '<h1 id="progress">装载固定机位…</h1><script type=module src="/source-code/sculta/tests/campus-render.mjs"></script>';
const cacheDir = join(dir, ".review-vite");
const server = await createServer({
  root,
  cacheDir,
  configFile: false,
  envFile: false,
  appType: "custom",
  publicDir: false,
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    hmr: false,
    cors: false,
    fs: { allow: [root, cacheDir] },
  },
  optimizeDeps: { include: ["three", "three/addons/objects/Reflector.js"] },
});
async function body(req, max = 12000000) {
  const buffers = [];
  let n = 0;
  for await (const chunk of req) {
    n += chunk.length;
    if (n > max) throw Error("Request too large");
    buffers.push(chunk);
  }
  return Buffer.concat(buffers);
}
let ended = false;
async function finish(code) {
  if (ended) return;
  ended = true;
  await server.close();
  rmSync(cacheDir, { recursive: true, force: true });
  process.exitCode = code;
}
server.middlewares.use(async (req, res, next) => {
  const url = req.url;
  if (!url?.startsWith("/review/")) return next();
  try {
    if (
      req.headers.host !== "127.0.0.1:" + port ||
      (req.method === "POST" && req.headers.origin !== origin)
    ) {
      res.writeHead(403).end();
      return;
    }
    const send = (content, type = "text/plain") => {
      res.writeHead(200, { "content-type": type, "cache-control": "no-store" });
      res.end(content);
    };
    if (req.method === "GET") {
      if (url === start) return send(head, "text/html;charset=utf-8");
      if (url === "/review/requests")
        return send(JSON.stringify({ input, places }), "application/json");
      if (data.has(url)) return send(data.get(url), "model/gltf-binary");
    }
    if (req.method !== "POST") return res.writeHead(404).end();
    if (url === "/review/failed") {
      console.error((await body(req, 65536)).toString());
      send("failed");
      setTimeout(() => finish(1), 150);
      return;
    }
    if (url === "/review/complete") {
      result.summary = JSON.parse((await body(req, 65536)).toString());
      let rejected = [];
      if (input === "walk") {
        const specs = new Map(places.flatMap((p) => p.机位.map((v) => [p.编号 + "-" + v.id, v])));
        const checked = inspectWalkingViews(specs, result.frames, result.summary);
        if (checked.absent.length) throw Error("Missing frames: " + checked.absent);
        rejected = checked.rejected;
      } else if (pending.size || result.summary.n !== count)
        throw Error("Missing frames: " + [...pending]);
      writeFileSync(join(dir, "capture.json"), JSON.stringify(result, null, 2) + "\n", {
        flag: "wx",
      });
      if (rejected.length) console.error("REJECTED", JSON.stringify(rejected));
      else console.log("COMPLETE", JSON.stringify(result.summary));
      send(rejected.length ? "rejected" : "ok");
      setTimeout(() => finish(rejected.length ? 1 : 0), 350);
      return;
    }
    const id = url.match(/^\/review\/frame\/(\d{3,}-\d\d)$/)?.[1];
    if (!id || !pending.has(id)) return res.writeHead(400).end();
    const camera = JSON.parse(req.headers["x-camera"]);
    const raw = await body(req);
    const picture = sharp(raw);
    const info = await picture.metadata();
    if (
      info.format !== "png" ||
      info.width !== camera.viewport[0] ||
      info.height !== camera.viewport[1] ||
      !info.hasAlpha
    )
      throw Error("Invalid image " + id);
    const webp = await picture.webp({ lossless: true, effort: 2 }).toBuffer();
    writeFileSync(join(dir, id + ".webp"), webp, { flag: "wx" });
    result.frames[id] = { ...camera, sha256: sha(webp) };
    pending.delete(id);
    if ((count - pending.size) % 10 === 0)
      console.log(new Date().toISOString(), id, count - pending.size, "/", count);
    send("ok");
  } catch (e) {
    console.error(e);
    res.writeHead(500).end(String(e));
  }
});
await server.listen();
console.log("READY", origin + start, input, places.length, count);
process.once("SIGTERM", () => finish(1));
process.once("SIGINT", () => finish(1));
