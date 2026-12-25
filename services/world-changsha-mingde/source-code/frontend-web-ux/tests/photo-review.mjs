// bun source-code/frontend-web-ux/tests/photo-review.mjs <new private folder> [S31,S32,S33,S35,S36,Y12,Y13 or trees] [photo|memory|2012] [tree-SW1,tree-W1,…]
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { cameraError } from "../../sculta/tests/view-metrics.mjs";
import section from "../../../test/实景增补/S32-通行断面.json";
import gallery from "../../../test/实景增补/S32-木刻展廊站位.json";
import rules from "../../../test/dataset/渲染约定.json";
import place from "../../../test/dataset/034-四箴堂木刻展廊/地点.json";
import eye from "../../../test/dataset/034-四箴堂木刻展廊/02-标准视图/06-第一人称/相机参数.json";
import feature from "../../../test/dataset/034-四箴堂木刻展廊/02-标准视图/06-第一人称/特征描述.json";
import { createServer } from "vite";
import { resolve, relative, join } from "node:path";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";

const root = resolve(import.meta.dir, "../../..");
// Compare the original orientation at the independently registered eight-step
// height. The full 107-camera run still tests the original absolute elevation.
function checkGallery(checks) {
  const shot = checks.find((s) => s.id === gallery.编号);
  assert(shot?.legal && shot.calls && shot.triangles, "Missing west-facing gallery");
  const [x, z, y] = section.实景版路点[gallery.对应路点];
  assert.deepEqual([x, z], [eye.位置[0], eye.位置[2]]);
  const delta = y - eye.地面高度;
  const expected = [...feature.世界矩阵];
  expected[13] += delta;
  const error = cameraError(
    eye,
    { ...feature, 世界矩阵: expected },
    {
      camera: shot.matrix.map((n) => +n.toFixed(7)),
      projection: shot.projection.map((n) => +n.toFixed(7)),
      viewport: [shot.w, shot.h],
    },
    place.模型包围盒米,
  );
  const height = Math.abs(shot.position[1] - y - eye.眼高);
  assert(
    height <= 0.04 &&
      error.viewport &&
      error.matrix <= rules.相机矩阵容差 &&
      error.pixel <= rules.控制点容差像素,
    "Gallery camera mismatch " + JSON.stringify(error),
  );
  shot.alignment = { source: gallery.原机位, delta, height, ...error };
}
const dir = resolve(process.argv[2] ?? ".");
const period = process.argv[4] ?? "photo";
const trunks = process.argv[3] === "trees";
const ids = (process.argv[5] ?? "").split(",").filter(Boolean);
const match = (
  process.argv[3] ?? (period === "memory" ? "S35" : period === "2012" ? "S35,S36" : "S31,S32,S33")
).split(",");
if (
  existsSync(dir) ||
  !["not-code/runtime", "../../.codex/goals"].some((p) => {
    const name = relative(resolve(root, p), dir);
    return name && !name.startsWith("..");
  }) ||
  !["photo", "memory", "2012"].includes(period) ||
  (!trunks &&
    !match.every((i) =>
      (period === "2012"
        ? ["S31", "S35", "S36", "Y12"]
        : period === "memory"
          ? ["S31", "S35"]
          : ["S31", "S32", "S33", "S35", "Y13"]
      ).includes(i),
    ))
)
  throw Error("Use a new private review folder and valid scenario list");
mkdirSync(dir, { recursive: true });
const cacheDir = join(dir, ".photo-vite");
const server = await createServer({
  root,
  cacheDir,
  configFile: false,
  envFile: false,
  appType: "custom",
  publicDir: false,
  server: {
    host: "127.0.0.1",
    port: 55752,
    hmr: false,
    cors: false,
    fs: { allow: [root, cacheDir] },
  },
  optimizeDeps: { include: ["three", "three/addons/objects/Reflector.js"] },
});
server.middlewares.use((req, res, next) => {
  if (req.url?.split("?")[0] !== "/photo/start") return next();
  res
    .writeHead(200, { "content-type": "text/html;charset=utf-8" })
    .end('<!doctype html><meta charset=utf-8><link rel="icon" href="data:,"><body></body>');
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome", headless: true });
  for (const tier of ["full", "compact"]) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.exposeFunction("savePhoto", (id, data) => {
      if (
        !(
          trunks ? /^tree-[a-zA-Z]+[1-9]\d*$/ : /^(?:S3[12356]|Y12|Y13)-\d\d(-bare|-winter|-dusk)?$/
        ).test(id) ||
        !data.startsWith("data:image/png;base64,")
      )
        throw Error("unexpected output");
      writeFileSync(
        join(dir, tier + "-" + id + ".png"),
        Buffer.from(data.slice(data.indexOf(",") + 1), "base64"),
        { flag: "wx" },
      );
      console.log(tier, id);
    });
    await page.goto(server.resolvedUrls.local[0] + "photo/start?edition=" + period);
    const checks = await page.evaluate(
      async ([tier, match, under, ids]) => {
        const { capture, trunks } = await import(
          "/source-code/frontend-web-ux/tests/photo-scene.mjs"
        );
        return under
          ? trunks(tier === "compact", window.savePhoto, ids)
          : capture(tier === "compact", match, window.savePhoto);
      },
      [tier, match, trunks, ids],
    );
    if (errors.length) throw Error(errors.join("\n"));
    if (match.includes("S32")) checkGallery(checks);
    writeFileSync(join(dir, tier + ".json"), JSON.stringify(checks, null, 2) + "\n", {
      flag: "wx",
    });
    await page.close();
    if (trunks) {
      if (checks.length !== (ids.length || (period === "photo" ? 65 : 17)))
        throw Error("Missing approach");
      const missing = checks.filter((e) => !e.leaf.pixels);
      console.log(
        tier,
        "tree entrances",
        checks.length,
        "minimum visible pixels",
        Math.min(...checks.map((c) => c.leaf.pixels)),
      );
      if (missing.length) {
        console.error(
          "Hidden leaves",
          missing.map((e) => e.id),
        );
        process.exitCode = 1;
      }
    }
  }
} finally {
  await browser?.close();
  await server.close();
  rmSync(cacheDir, { recursive: true, force: true });
}
