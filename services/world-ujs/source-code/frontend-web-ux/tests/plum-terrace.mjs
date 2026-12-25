// Stand on the existing northern approach. Only keyboard and mouse change the pose.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";
import { startBackend } from "../../backend-service/index.ts";

const [pw, client, out] = process.argv.slice(2);
if (!out) throw Error("Pass Playwright manifest, client directory and a fresh results path");
const plan = JSON.parse(readFileSync(resolve(import.meta.dir, "../../../test/dataset/梅园圆台复测.json")));
const { chromium } = createRequire(resolve(pw))("playwright");
mkdirSync(out);
const browser = await chromium.launch({ channel: process.env.CHANNEL || "msedge" });
const server = await startBackend(resolve(client), 0);
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const result = { pass: false, errors: [], stops: [] };
page.on("pageerror", error => result.errors.push(String(error)));
page.on("requestfailed", request => result.errors.push(request.url()));
page.on("response", response => { if (response.status() >= 400) result.errors.push(response.url()) });
const pose = () => page.evaluate(() => JSON.parse(document.querySelector("#scene").dataset.pose));

async function stop(name, target) {
  const p = await pose();
  result.stops.push({ name, pose: p });
  await page.screenshot({ path: join(out, name + ".png") });
  if (target) assert(Math.hypot(p[0] - target[0], p[1] - target[1]) <= plan.允许偏差,
    "Missed " + name + " at " + p.slice(0, 2));
}
async function step(name, target, heading) {
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(([y, sign]) => {
      const p = JSON.parse(document.querySelector("#scene").dataset.pose);
      return (p[1] - y) * sign >= 0 || window.stuck > 25;
    }, [target[1], heading], { timeout: 15000 });
  } finally { await page.keyboard.up("w") }
  await stop(name, target);
}
try {
  const [x, y] = plan.起点;
  const save = { x, y, yaw: Math.PI, pitch: -.19, third: false, ride: 0, outfit: 0, id: plan.地点 };
  await page.addInitScript(s => localStorage.setItem("world-ujs.walk.v1", JSON.stringify(s)), save);
  await page.goto(new URL("/?labels=off&hour=0&prefetch=off", server.url).href);
  await page.waitForSelector("canvas[data-ready]");
  await page.waitForLoadState("networkidle");
  await stop("start", plan.起点);
  result.config = await page.locator("[data-config]").getAttribute("data-config");
  const file = name => readFileSync(join(client, "assets", name));
  const atlas = JSON.parse(file(result.config.split("/").at(-1)));
  const heights = gunzipSync(Buffer.concat(atlas.surface.map(file)));
  const water = gunzipSync(Buffer.concat(atlas.water.map(file)));
  await page.evaluate(() => {
    window.samples = [];
    window.stuck = 0;
    let walking = false;
    window.addEventListener("keydown", e => { if (e.key.toLowerCase() === "w") walking = true });
    window.addEventListener("keyup", e => { if (e.key.toLowerCase() === "w") walking = false });
    function record(t) {
      const p = JSON.parse(document.getElementById("scene").dataset.pose);
      const last = window.samples.at(-1);
      window.stuck = walking && last && last[1] === p[0] && last[2] === p[1] ? window.stuck + 1 : 0;
      window.samples.push([t, ...p, document.querySelector("#status").innerText]);
      requestAnimationFrame(record);
    }
    requestAnimationFrame(record);
  });
  await step("junction", plan.中点, -1);
  await step("terrace", plan.终点, -1);
  await page.keyboard.down("w");
  try { await page.waitForFunction(() => window.stuck > 25, null, { timeout: 5000 }) }
  finally { await page.keyboard.up("w") }
  await stop("edge");
  const at = (await pose())[1];
  assert(at >= plan.边缘范围[0] && at <= plan.边缘范围[1], "Expected a dry landing at the bank");
  await page.mouse.move(310, 365);
  await page.mouse.down();
  await page.mouse.move(834, 365);
  await page.mouse.up();
  await page.waitForTimeout(200);
  await step("return-junction", plan.中点, 1);
  await step("return", plan.起点, 1);
  const frames = await page.evaluate(() => window.samples);
  for (const [, a, b, z, , , , status] of frames) {
    const j = (Math.round(b) + 850) * 1800 + Math.round(a) + 900;
    assert(heights[j] && !water[j] && Math.abs(z - 1.7 - (heights[j] - 30) / 10) < .00001);
    assert.equal(status, "步行");
  }
  assert.deepEqual(result.errors, []);
  result.pass = true;
} catch (error) {
  result.errors.push(String(error));
  process.exitCode = 1;
} finally {
  const frames = await page.evaluate(() => window.samples ?? []).catch(() => []);
  result.sampleCount = frames.length;
  writeFileSync(join(out, "frames.json"), JSON.stringify(frames));
  writeFileSync(join(out, "summary.json"), JSON.stringify(result, null, 2));
  console.log(result);
  await browser.close();
  server.stop(true);
}
