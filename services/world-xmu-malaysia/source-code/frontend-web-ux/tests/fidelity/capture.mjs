import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join, relative, resolve } from "node:path";
import assert from "node:assert/strict";

const service = fileURLToPath(new URL("../../../../", import.meta.url));
const dataset = join(service, "test/dataset");
const json = async (path) => JSON.parse(await readFile(path, "utf8"));
const hash = (data) => createHash("sha256").update(data).digest("hex");
const degrees = Math.PI / 180;

// Never load or expose the evidence over HTTP. Only send poses to the regular test fixture.
async function poses() {
  const shots = [];
  for (const place of (await json(join(dataset, "索引.json"))).地点) {
    for (const view of place.机位) {
      const c = await json(join(dataset, place.目录, "02-标准视图", view, "相机参数.json"));
      if (c.投影 !== "透视" || c.坐标系 !== place.坐标版本) continue;
      const [x, y, z] = c.位置;
      shots.push({
        key: place.编号 + "-" + c.来源,
        eye: {
          x,
          y,
          z,
          yaw: -c.朝右角度 * degrees,
          pitch: c.仰角度 * degrees,
          door: c.入口门开度 ?? 1,
        },
        dark: c.时段 === "夜间" ? 1 : 0,
        hfov: c.水平视野度,
      });
    }
  }
  return shots;
}

assert(process.argv[2], "Use node tests/fidelity/capture.mjs <new private directory> [poses.json]");
const out = resolve(process.argv[2]);
assert(relative(service, out).startsWith(".."), "Store measurements outside the service");
const tasks = process.argv[3] ? await json(process.argv[3]) : await poses();
assert(tasks.length > 0 && new Set(tasks.map((t) => t.key)).size === tasks.length);
const viewport = { width: 960, height: 540 };
await mkdir(out);
const cache = await mkdtemp(join(tmpdir(), "xmum-survey-"));
let server, browser;
try {
  server = await createServer({
    root: join(service, "source-code/frontend-web-ux"),
    configFile: false,
    envFile: false,
    appType: "mpa",
    cacheDir: cache,
    server: {
      host: "127.0.0.1",
      port: 0,
      hmr: false,
      fs: { allow: [join(service, "source-code"), join(service, "node_modules"), cache] },
    },
  });
  await server.listen();
  const origin = new URL(server.resolvedUrls.local[0]).origin;
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-gpu", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, serviceWorkers: "block" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("requestfailed", (r) => errors.push([r.url(), r.failure()]));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 500));
  });
  page.on("response", (r) => {
    if (r.status() >= 400 || new URL(r.url()).origin !== origin) errors.push(r.url());
  });
  await page.goto(origin + "/tests/views.html", { waitUntil: "domcontentloaded" });
  const frames = [];
  for (const task of tasks) {
    const { key, ...options } = task;
    assert(/^[0-9A-Za-z_-]+$/.test(key));
    const info = await page.evaluate(async (options) => (await window.study)(options), options);
    assert.deepEqual(errors, []);
    assert(info.groundReady && info.minAlpha === 255 && info.projection.length === 16);
    assert.deepEqual(info.dimensions, [viewport.width, viewport.height]);
    const bytes = await page.screenshot({ path: join(out, key + ".png"), timeout: 30000 });
    await writeFile(join(out, key + ".json"), JSON.stringify(info, null, 2) + "\n");
    frames.push({ key, sha256: hash(bytes), camera: info.camera, fov: info.fov });
    if (frames.length % 25 === 0) console.log(key, frames.length, "/", tasks.length);
  }
  assert.deepEqual(errors, []);
  await writeFile(
    join(out, "frames.json"),
    JSON.stringify(
      { time: new Date().toISOString(), browser: browser.version(), viewport, frames, errors },
      null,
      2,
    ) + "\n",
  );
  console.log("Ready", frames.length);
} finally {
  await browser?.close();
  await server?.close();
  await rm(cache, { recursive: true, force: true });
}
