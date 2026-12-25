// Capture the actual gameplay renderer. Browser reads the game and its local assets only.
// Cameras come from the fixed dataset. Neither references nor assertions enter WebGL.
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import sharp from "sharp";
const { values } = parseArgs({
  options: {
    out: { type: "string" },
    service: { type: "string" },
    seed: { type: "string", default: "517" },
    sites: { type: "string" },
    sections: { type: "boolean" },
    actions: { type: "boolean" },
    supplement: { type: "boolean" },
    edition: { type: "string", default: "v5.1" },
    trails: { type: "string" },
    views: { type: "string", default: "player,east,west,south,north,above" },
  },
});
const home = fileURLToPath(new URL("../../../../", import.meta.url));
const target = resolve(values.service || home);
const root = join(target, "source-code/frontend-web-ux");
const dataset = join(home, "test/dataset");
const get = async (path) => JSON.parse(await readFile(join(dataset, path), "utf8"));
const index = await get("索引.json");
const wanted = values.sites?.split(",");
if (!["v2", "v3", "v4", "v5", "v5.1"].includes(values.edition))
  throw Error("Unknown evidence edition");
const extra = values.supplement ? await get("../supplements/v2/补充视角.json") : null;
if (extra)
  for (const [prior, layer] of [
    ["v2", "v3"],
    ["v3", "v4"],
    ["v4", "v5"],
  ]) {
    if (values.edition === prior) break;
    const changes = await get("../supplements/" + layer + "/补充视角.json");
    if (changes.继承 !== prior || changes.保留 !== extra.保留) throw Error("增补版本不符");
    for (const [id, list] of Object.entries(changes.地点)) {
      const all = [...(extra.地点[id] ?? []), ...list];
      if (new Set(all.map((row) => row[0])).size !== all.length) throw Error("增补机位冲突 " + id);
      extra.地点[id] = all;
    }
  }
if (extra && (extra.保留 !== index.版本 || values.trails || values.sections))
  throw Error("补拍须单独运行并与冻结清单对应");
const places = index.地点.filter(
  (q) => (!wanted || wanted.includes(q.编号)) && (!extra || extra.地点[q.编号]),
);
const seed = Number(values.seed);
if (
  (!places.length && !values.trails) ||
  !Number.isSafeInteger(seed) ||
  (values.trails && values.sections) ||
  (values.actions && !values.trails)
)
  throw Error("Invalid sites or seed");
const out = values.out ? resolve(values.out) : await mkdtemp(join(tmpdir(), "zz-player-"));
if (
  out === dataset ||
  out.startsWith(dataset + "/") ||
  out === join(target, "dist/client") ||
  out.startsWith(join(target, "dist/client") + "/")
)
  throw Error("采集图须保存在独立运行目录");
const staging = await mkdtemp(join(tmpdir(), "zz-capture-"));
const viewport = { width: 1152, height: 720 };
const views = values.views.split(",");
sharp.concurrency(1);
const server = await createServer({
  root,
  optimizeDeps: { include: ["three", "meshoptimizer/decoder"] },
  configFile: false,
  envFile: false,
  appType: "mpa",
  cacheDir: staging,
  server: { host: "127.0.0.1", port: 0, fs: { allow: [target, staging] }, hmr: false },
});
let browser;
try {
  await server.listen();
  const url = server.resolvedUrls.local[0];
  console.log("capture", process.pid, url, out, places.length, seed);
  await mkdir(out, { recursive: true });
  browser = await chromium.launch({ channel: "chrome", timeout: 90000 });
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url() + " " + r.status());
  });
  page.on("console", (m) => {
    if (m.type() === "error" || /INVALID_OPERATION|INVALID_VALUE|保留基础建筑/.test(m.text()))
      errors.push(m.text().slice(0, 240));
  });
  await page.route("**/*", (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  await page.goto(url + "tests/inspect.html?walk&inspect&prefetch=0&seed=" + seed, {
    timeout: 90000,
  });
  await page.waitForFunction(() => !!window.inspect, null, { timeout: 90000 });
  await page.evaluate(async () => {
    const [{ Navigation }, { Journey }, { places }, { groundSite }] = await Promise.all(
      ["navigation", "journey", "places", "landmark-sites"].map((m) => import("/src/" + m + ".ts")),
    );
    const w = window.tourWorld;
    w.info.autoReset = false;
    const nav = new Navigation(w.land, w.trees);
    const j = new Journey(nav);
    window.choose = ({ id, name, foot, box, xyz, angle }) => {
      const [x, z] = xyz;
      const [width, depth, h] = box;
      const [cx, cz] = foot;
      const arrival = places.find((p) => p.name === name || (id === "044" && p.id === "dining"));
      const custom = {
        "004": [-6.2, 133, 0.25, 0.12],
        "005": [29, 133, -0.25, 0.12],
        "011": [0, 40, 0, 0.12],
        106: [-4, 51, 0.09, 0.28],
        "002": [1.8, 113.5, -0.026, 0.15],
      }[id];
      const desired =
        arrival ||
        (custom
          ? { x: custom[0], z: custom[1], yaw: custom[2], pitch: custom[3] }
          : {
              x: cx,
              z: cz,
              yaw: Math.atan2(x - cx, cz - z),
              pitch: Math.min(0.33, (h / Math.max(52, Math.hypot(x - cx, z - cz))) * 0.3),
            });
      const p = nav.nearest(desired, 12);
      const legal = !!p && j.moveTo({ ...desired, ...p });
      const poses = legal ? { player: { ...j.eye } } : {};
      const size = Math.max(width, depth, 16);
      const ground = w.land.ground(x, z);
      for (const [key, bearing] of Object.entries({
        east: 0,
        west: Math.PI,
        south: -Math.PI / 2,
        north: Math.PI / 2,
        above: 0,
      })) {
        const tilt = key === "above" ? 1.538 : angle;
        const rise = ground + Math.min(24, h * 0.38);
        const length =
          key === "above" ? size * 1.12 + Math.min(h, 35) : Math.max(28, size * 0.86 + h * 0.55);
        const distance = Math.cos(tilt) * length;
        poses[key] = {
          x: x + Math.sin(bearing) * distance,
          y: rise + Math.sin(tilt) * length,
          z: z + Math.cos(bearing) * distance,
          yaw: -bearing,
          pitch: -tilt,
          fov: 56,
        };
      }
      return {
        poses,
        desired,
        missing: !legal,
        feet: legal ? j.feet : null,
        offset: legal ? Math.hypot(p.x - desired.x, p.z - desired.z) : null,
      };
    };
    // The fine model is streamed asynchronously. Wait for it or fail the capture.
    window.frameAt = async (frame) => {
      const w = window.tourWorld;
      let prior;
      // The archived 75 game draws dusk natively and predates the extra lamp module.
      if (frame.dusk === 2 && w.prepareNight) await w.prepareNight();
      const t0 = performance.now();
      const canvas = document.querySelector("canvas");
      const draw = () =>
        window.inspect({ frame, t: 0, dpr: 1, dusk: frame.dusk ?? 0, layer: "scene" });
      draw();
      while (w.landmarks.loading || (w.landmarks.wanted && !w.landmarks.current)) {
        if (performance.now() - t0 > 20000) throw Error("等候精细模型超时");
        await new Promise((resolve) => setTimeout(resolve, 30));
        draw();
      }
      const present = canvas.dataset.detail;
      const candidate = groundSite(frame);
      prior = w.landmarks.wanted?.id || "";
      if (present !== prior) throw Error("模型切换未结束 " + present + " / " + prior);
      w.info.reset();
      const res = window.inspect({
        frame,
        capture: true,
        t: 0,
        dpr: 1,
        dusk: frame.dusk ?? 0,
        layer: "scene",
      });
      return {
        png: res.image.split(",")[1],
        detail: present,
        nearest: candidate?.id,
        triangles: res.stats.triangles,
        calls: res.stats.calls,
      };
    };
  });
  const conditions = {
    browser: browser.version(),
    viewport,
    seed,
    dpr: 1,
    light: "day",
    time: 0,
    roster: index.版本,
  };
  await writeFile(join(out, "conditions.json"), JSON.stringify(conditions, null, 2));
  const work = values.actions
    ? places.flatMap((p) =>
        ["交互01", "交互02"].map((action) => ({ 编号: p.编号 + "/" + action, 名称: p.目录 })),
      )
    : values.trails
      ? (await get("路线.json"))
          .filter((r) => !wanted || wanted.includes(r.编号))
          .map((r) => ({ 编号: r.编号, 名称: r.名称, 目录: null, route: r }))
      : places;
  for (const p of work) {
    if (values.trails) {
      const trace = JSON.parse(
        await readFile(join(values.trails, p.编号.replace("/", "-") + ".json"), "utf8"),
      );
      const run = trace.both.find((b) => b.seed === seed);
      if (!run || trace.id !== p.编号) throw Error("缺少路线记录 " + p.编号);
      const path = join(out, p.编号);
      await mkdir(path, { recursive: true });
      const frames = [];
      let previous;
      for (let i = 0; i < run.samples.length; i++) {
        const [tick, x, y, z, yaw, leg, back] = run.samples[i];
        if (values.actions) {
          // Snapshot the first step, the approach to contact, and the turn
          // from the paired trace. A failure to start yields no made-up frame.
          if (
            !tick ||
            back ||
            !(
              i === 1 ||
              !run.samples[i + 1] ||
              run.samples[i + 1][6] === 1 ||
              (!frames.find((f) => f.tick >= run.turnaround * 30) && tick >= run.turnaround * 30)
            )
          )
            continue;
        } else if (leg === 0) continue;
        const next = run.samples[i + 1];
        if (
          !values.actions &&
          previous &&
          previous.leg === leg &&
          previous.back === back &&
          Math.hypot(x - previous.x, z - previous.z) < 24 &&
          next &&
          next[5] === leg &&
          next[6] === back
        )
          continue;
        // Each tick is read from the replay. This supplementary rendering has
        // no effect on actual character motion or its independent acceptance.
        const frame = { x, y: y + 1.68, z, yaw, pitch: values.actions ? -0.27 : -0.075, fov: 60 };
        const { png, ...shot } = await page.evaluate((o) => window.frameAt(o), frame);
        const buf = Buffer.from(png, "base64");
        const file = (back ? "return" : "out") + "-" + leg + "-" + tick + ".png";
        await writeFile(join(path, file), buf);
        frames.push({
          file,
          tick,
          leg,
          back,
          frame,
          ...shot,
          sha256: createHash("sha256").update(buf).digest("hex"),
        });
        previous = { leg, back, x, z };
      }
      await writeFile(
        join(path, "capture.json"),
        JSON.stringify({ id: p.编号, roster: trace.roster, ok: run.ok, frames }, null, 2),
      );
      console.log(p.编号, p.名称, frames.length, run.ok);
      if (errors.length) throw Error(errors.join("\n"));
      continue;
    }
    const a = await get(p.目录 + "/地点.json"),
      cases = await get(p.目录 + "/07-测试用例/多视角复核.json");
    const path = join(out, p.编号);
    await mkdir(path, { recursive: true });
    const config = {
      id: p.编号,
      name: a.名称,
      foot: cases.玩家初始点,
      box: a.范围宽深高,
      xyz: [a.位置[0], a.位置[2]],
      angle: [
        "道路",
        "桥位",
        "路口",
        "广场",
        "山林",
        "桥梁",
        "楼梯",
        "花坛",
        "运动场",
        "球场",
        "水景",
        "湖泊",
        "花园",
      ].includes(a.类型)
        ? 0.72
        : 0.39,
    };
    const launch = await page.evaluate((o) => window.choose(o), config);
    // For long streets, retain the original whole view and inspect subspans
    // separately at ordinary camera distances to avoid the gameplay far plane.
    if (values.sections) {
      if (Math.max(...config.box) <= 265) continue;
      const [x, z] = config.xyz,
        [dx, dz] = config.box;
      const nx = Math.max(1, Math.ceil(dx / 215)),
        nz = Math.max(1, Math.ceil(dz / 150));
      launch.poses = {};
      for (let row = 0; row < nz; row++)
        for (let col = 0; col < nx; col++) {
          const x0 = x + dx * ((col + 0.5) / nx - 0.5),
            z0 = z + dz * ((row + 0.5) / nz - 0.5);
          launch.poses["section-" + (row + 1) + "-" + (col + 1)] = {
            x: x0,
            y: 180,
            z: z0 + 5.91,
            yaw: 0,
            pitch: -1.538,
            fov: 56,
          };
        }
    }
    if (extra) {
      launch.poses = {};
      for (const [tag, source, note, from, to, light] of extra.地点[p.编号]) {
        if (
          !/^[a-z0-9-]+$/.test(tag) ||
          !source ||
          (light !== undefined && light !== "夜间") ||
          !note ||
          launch.poses[tag] ||
          from.length !== 3 ||
          to.length !== 3 ||
          ![...from, ...to].every(Number.isFinite)
        )
          throw Error("无效补拍 " + p.编号 + " " + tag);
        const [x, y, z] = from;
        const [dx, dy, dz] = to.map((value, i) => value - from[i]);
        launch.poses[tag] = {
          x,
          y,
          z,
          yaw: Math.atan2(dx, -dz),
          pitch: Math.atan2(dy, Math.hypot(dx, dz)),
          ...(light === "夜间" ? { dusk: 2 } : {}),
          fov: 60,
        };
      }
    }
    const result = {
      ...config,
      ...launch,
      ...(extra ? { supplement: extra.地点[p.编号] } : {}),
      shots: {},
    };
    for (const key of values.sections || extra ? Object.keys(launch.poses) : views) {
      if (launch.missing && key === "player") continue;
      const frame = launch.poses[key];
      if (!frame) throw Error("Unknown view " + key);
      const { png, ...shot } = await page.evaluate((o) => window.frameAt(o), frame);
      const buf = Buffer.from(png, "base64");
      const stats = await sharp(buf).stats();
      if (shot.triangles < 1000 || stats.channels[1].stdev < 1)
        throw Error("Empty " + p.编号 + key);
      const sha256 = createHash("sha256").update(buf).digest("hex");
      await writeFile(join(path, key + ".png"), buf);
      result.shots[key] = { sha256, ...shot };
    }
    await writeFile(join(path, "capture.json"), JSON.stringify(result, null, 2));
    console.log(p.编号, a.名称, launch.missing ? "无落脚点" : Object.keys(result.shots).length);
    if (errors.length) throw Error(errors.join("\n"));
  }
} finally {
  await browser?.close();
  await server.close();
  await rm(staging, { recursive: true, force: true });
}
