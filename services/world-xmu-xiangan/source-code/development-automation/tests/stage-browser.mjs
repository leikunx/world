// Browser controller regression only. No WebGL or visual score.
import { readFileSync, writeFileSync } from "node:fs";
import { buildSync } from "esbuild";
import assert from "node:assert/strict";
const bundle = () =>
  buildSync({
    stdin: {
      resolveDir: process.cwd() + "/source-code/frontend-web-ux",
      contents: `
import {PerspectiveCamera,Group} from "three";
import {musicStage} from "./music-stage";
import {setupPlay} from "./play";
import {SceneFrames} from "./scene-frames";
import {findPlace,saveKey} from "./places";
import {elevation} from "./elevation";
const model=new Group();
model.userData.elevation=elevation;
musicStage(model);
const game=setupPlay(model,new PerspectiveCamera(),{},document.querySelector("canvas"),new SceneFrames(()=>{}),()=>{},()=>{},document.querySelector("output"));
if(localStorage.getItem(saveKey))game.resume();
else game.place(findPlace("music-stage"));
window.pose=game.snapshot;
`,
    },
    bundle: true,
    minify: true,
    write: false,
  });
const file = process.env.XIANGAN_TEST_BUNDLE;
if (process.argv.includes("--prepare")) {
  writeFileSync(file, bundle().outputFiles[0].contents);
  process.exit(0);
}
const script = file ? readFileSync(file) : Buffer.from(bundle().outputFiles[0].contents);
const { chromium } = await import("@playwright/test");
const browser = await chromium.launch({
  channel: process.env.XIANGAN_BROWSER_CHANNEL || undefined,
  args: [
    "--disable-gpu",
    "--disable-background-networking",
    "--disable-extensions",
    "--renderer-process-limit=1",
    "--disable-component-update",
    "--disable-sync",
  ],
});
try {
  console.log("Browser ready", browser.version());
  const page = await browser.newPage({ viewport: { width: 320, height: 240 } });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.route("**/*", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<canvas></canvas><output></output><div id="play"><button id="car"></button><button id="fly"></button></div><span id="altimeter"></span><button id="start"></button><button id="resume"></button>',
    }),
  );
  const init = () => page.addScriptTag({ url: "/controller.js" });
  await page.route("**/controller.js", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: script,
    }),
  );
  await page.clock.install();
  await page.goto("http://localhost/stage-controller");
  await init();
  const pose = () => page.evaluate(() => window.pose());
  const start = await pose();
  console.log(start);
  assert.equal(start.z, -205);
  await page.keyboard.down("s");
  for (let i = 0; i < 16 && (await pose()).z > -229; i++) await page.clock.runFor(1000);
  await page.keyboard.up("s");
  await page.clock.runFor(700);
  const before = await pose();
  console.log({ start, before });
  assert.ok(before.z < -228 && before.z > -250);
  await page.reload();
  await init();
  const after = await pose();
  console.log({ start, before, after });
  assert.deepEqual(errors, []);
  assert.equal(after.mode, "walk");
  assert.ok(
    Math.abs(before.yaw - after.yaw) < 0.001 && Math.abs(before.pitch - after.pitch) < 0.001,
  );
  assert.ok(Math.hypot(after.x - before.x, after.z - before.z) < 0.15);
} finally {
  await browser.close();
}
