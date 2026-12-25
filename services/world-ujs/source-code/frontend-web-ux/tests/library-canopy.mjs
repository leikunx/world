// Replay both arcade walks with real input. The initial walk save is the only pose write.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { startBackend } from "../../backend-service/index.ts";

const [pw, client, out] = process.argv.slice(2);
if (!out) throw Error("Pass Playwright manifest, client directory and a fresh results path");
const { chromium } = createRequire(resolve(pw))("playwright");
const spec = JSON.parse(readFileSync(resolve(import.meta.dir, "../../../test/dataset/图书馆檐下复测.json")));
const angle = spec.旋转角度 * Math.PI / 180;
const c = Math.cos(angle), s = Math.sin(angle), [x0, y0] = spec.原点;
const world = ([x, y]) => [x0 + c*x - s*y, y0 + s*x + c*y];
const write = (name, data) => writeFileSync(join(out, name + ".json"), JSON.stringify(data));
mkdirSync(out);
const browser = await chromium.launch({channel:process.env.CHANNEL || "msedge"});
const server = await startBackend(resolve(client), 0);
const summary = [];
try {
  for (const lane of spec.通道) {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    const [x, y] = world(lane.起步);
    const yaw = Math.sign(lane.终点[0]-lane.起步[0])*Math.PI/2-angle;
    const errors = [];
    const result = {name:lane.名称, pass:false, errors, stops:[]};
    summary.push(result);
    page.on("pageerror", e => errors.push(e.message));
    page.on("requestfailed", r => errors.push(r.url()));
    page.on("response", r => {if (r.status() >= 400) errors.push(r.url())});
    async function stop(id, target) {
      const p = await page.locator("#scene").evaluate(el => JSON.parse(el.dataset.pose));
      result.stops.push({id, pose:p});
      await page.screenshot({path:join(out, lane.名称+"-"+id+".png")});
      assert(Math.hypot(p[0]-target[0], p[1]-target[1]) <= spec.允许偏差, id+" missed");
    }
    try {
      await page.addInitScript(save => localStorage.setItem("world-ujs.walk.v1", JSON.stringify(save)),
        {id:spec.地点, x, y, yaw, pitch:.12, third:false, ride:0, outfit:0});
      await page.goto(new URL("/?hour=0&prefetch=off&labels=off", server.url).href);
      await page.waitForSelector("canvas[data-ready]");
      await page.waitForLoadState("networkidle");
      result.config = await page.locator("[data-config]").getAttribute("data-config");
      await stop("start", [x,y]);
      await page.evaluate(() => {
        const scene = document.querySelector("#scene");
        window.framesSeen = [];
        function record(t) {
          const pose = JSON.parse(scene.dataset.pose);
          const last = window.framesSeen.at(-1);
          window.blocked = last && last[1] === pose[0] && last[2] === pose[1] ? window.blocked+1 : 0;
          window.framesSeen.push([t,...pose,document.querySelector("#status").innerText,document.visibilityState]);
          requestAnimationFrame(record);
        }
        requestAnimationFrame(record);
      });
      for (const [id, key, dest] of [["end","w",lane.终点],["return","s",lane.起步]]) {
        const target = world(dest);
        await page.evaluate(() => {window.blocked=0});
        await page.keyboard.down("Shift");
        await page.keyboard.down(key);
        try {
          await page.waitForFunction(([a,b]) => {
            const [px,py] = JSON.parse(document.querySelector("#scene").dataset.pose);
            return Math.hypot(px-a,py-b)<.22 || window.blocked>32;
          },target,{timeout:11000});
        } finally {
          await page.keyboard.up(key);
          await page.keyboard.up("Shift");
        }
        await stop(id,target);
      }
      const frames = await page.evaluate(() => window.framesSeen);
      assert(frames.length>2);
      for (const [,a,b,z,,,,state,visible] of frames) {
        assert(Math.abs((b-y)*c-(a-x)*s) < spec.允许偏差, "Side slip");
        assert(Math.abs(z-1.7-spec.预期高度)<.01, "Unexpected ground");
        assert.equal(visible,"visible");
        assert.equal(state,"步行");
      }
      assert.deepEqual(errors, []);
      result.pass = true;
    } catch (e) {
      errors.push(String(e));
      process.exitCode=1;
    } finally {
      const frames = await page.evaluate(() => window.framesSeen ?? []).catch(() => []);
      result.samples=frames.length;
      write(lane.名称,frames);
      await page.close();
    }
  }
} finally {
  write("summary",summary);
  console.log(summary);
  await browser.close();
  server.stop(true);
}
