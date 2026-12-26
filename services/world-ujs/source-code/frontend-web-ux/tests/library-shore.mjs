// Straight walks on the shore, in sports grounds and on the Sanjiang approach. The initial
// saved game is the only pose write. All subsequent movement is keyboard input.
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { startBackend } from "../../backend-service/index.ts";

const [pw, client, out, option] = process.argv.slice(2);
if (!out) throw Error("Pass Playwright manifest, client directory and a fresh results path");
const { chromium } = createRequire(resolve(pw))("playwright");
const plans = new Map([
  [undefined, "图书馆水岸复测.json"],
  ["--inlet", "图书馆临水台地复测.json"],
  ["--jingjiang", "京江碰撞复测.json"],
  ["--sanjiang", "三江楼前场碰撞复测.json"],
]);
const plan = plans.get(option);
if (!plan) throw Error("Unknown walk plan");
const spec = JSON.parse(readFileSync(resolve(import.meta.dir, "../../../test/dataset", plan)));
const write = (name, data) => writeFileSync(join(out, name + ".json"), JSON.stringify(data));
mkdirSync(out);
const browser = await chromium.launch({channel:process.env.CHANNEL || "msedge"});
const server = await startBackend(resolve(client), 0);
const summary = [];
try {
  for (const lane of spec.通道) {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    const [x, y] = lane.起步;
    const checkLimit = lane.阻挡 && Number.isFinite(spec.停步上限);
    const yaw = lane.朝向*Math.PI/180;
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
      const gap = Math.hypot(p[0]-target[0], p[1]-target[1]);
      if (checkLimit && id === "end") {
        assert(gap <= spec.停步上限, "Stopped too far from obstacle");
        assert(Math.hypot(p[0]-x, p[1]-y) > 1, "No approach");
      } else assert(gap <= spec.允许偏差, id+" missed");
    }
    try {
      await page.addInitScript(save => localStorage.setItem("world-ujs.walk.v1", JSON.stringify(save)),
        {id:lane.地点 ?? spec.地点, x, y, yaw, pitch:.12, third:false, ride:0, outfit:0});
      await page.goto(new URL("/?hour=0&prefetch=off&labels=off", server.url).href);
      await page.waitForSelector("canvas[data-ready]");
      await page.waitForLoadState("networkidle");
      result.config = await page.locator("[data-config]").getAttribute("data-config");
      const file = name => readFileSync(join(client, "assets", name));
      const atlas = JSON.parse(file(result.config));
      const grid = key => gunzipSync(Buffer.concat(atlas[key].map(file)));
      const ground = grid("surface"), water = grid("water");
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
        const target = dest;
        const collision = lane.阻挡 && key === "w";
        await page.evaluate(() => {window.blocked=0});
        await page.keyboard.down("Shift");
        await page.keyboard.down(key);
        try {
          await page.waitForFunction(([a,b,blocked,angle,limit]) => {
            const [px,py] = JSON.parse(document.querySelector("#scene").dataset.pose);
            return (!blocked && Math.hypot(px-a,py-b)<.22) || window.blocked>32 ||
              (limit && (a-px)*Math.sin(angle)+(b-py)*Math.cos(angle)<=0);
          },[...target,collision,yaw,checkLimit && collision],{timeout:16000});
          if (collision) assert(await page.evaluate(() => window.blocked>32), "No sustained stop before obstacle");
        } finally {
          await page.keyboard.up(key);
          await page.keyboard.up("Shift");
        }
        await stop(id,target);
      }
      const frames = await page.evaluate(() => window.framesSeen);
      assert(frames.length>2);
      let previous;
      for (const [,a,b,z,,,,state,visible] of frames) {
        if (checkLimit) {
          const remaining = (lane.终点[0]-a)*Math.sin(yaw)+(lane.终点[1]-b)*Math.cos(yaw);
          assert(remaining > 0, "Crossed obstacle centre line");
          if (previous) assert(Math.hypot(a-previous[0], b-previous[1]) <= .401, "Teleport");
          previous = [a,b];
        }
        assert(Math.abs((b-y)*Math.sin(yaw)-(a-x)*Math.cos(yaw)) < spec.允许偏差, "Side slip");
        const i = (Math.round(b)+850)*1800 + Math.round(a)+900;
        const boating = !!lane.水域 && Math.round(a)>=lane.水域[0] && Math.round(a)<=lane.水域[1];
        const footing = boating ? water[i] : ground[i];
        assert(footing && !(boating ? ground[i] : water[i]) && Math.abs(z-1.7-(footing-30)/10)<.00001, "Unexpected ground");
        if (lane.树心) assert(Math.hypot(a-lane.树心[0],b-lane.树心[1])>lane.半径,"Camera inside trunk");
        assert.equal(visible,"visible");
        assert.equal(state, boating ? "驾艇" : "步行");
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
