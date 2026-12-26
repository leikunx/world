// Observe the rig's real draw calls. A downloaded GLB need not be on screen yet.
import { startBackend } from "../../backend-service/index.ts";
import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const [manifest, client, out] = process.argv.slice(2);
if (!out) throw Error("Pass the Playwright manifest, client and an unused output folder");
const { chromium } = createRequire(resolve(manifest))("playwright");
mkdirSync(out);
const browser = await chromium.launch({ channel: process.env.CHANNEL || "msedge", headless: true });
const server = await startBackend(resolve(client), 0);
const summary = [];
try {
  for (const parallel of [true, false]) {
    const p = await browser.newPage({viewport: {width: 1280, height: 720}});
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    p.on("console", m => { if (m.type()==="error") errors.push(m.text()) });
    await p.addInitScript(allow => {
      const proto = WebGL2RenderingContext.prototype;
      const extension = proto.getExtension;
      const source = proto.shaderSource;
      const attach = proto.attachShader;
      const use = proto.useProgram;
      const shaders = new WeakSet(), rigs = new WeakSet();
      let rig = false;
      const state = window.record = {parallel: false, draws: 0, contexts: [], mapPaints: 0};
      const fill = CanvasRenderingContext2D.prototype.fillRect;
      CanvasRenderingContext2D.prototype.fillRect = function(...args) {
        const result = fill.apply(this, args);
        if (this.canvas.id === "compact" && args[2] === this.canvas.width && args[3] === this.canvas.height) {
          state.mapPaints++;
        }
        return result;
      };
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type,...args) {
        if (type === "2d") {
          if (this.id === "radar" || this.id === "compact") state.contexts.push(this.id);
          if (!this.id && this.width === 96 && this.height === 96) state.contexts.push("shadow");
        }
        return getContext.call(this, type, ...args);
      };
      proto.getExtension = function(name){
        if (name !== "KHR_parallel_shader_compile") return extension.call(this, name);
        const result = allow ? extension.call(this, name) : null;
        state.parallel = !!result;
        return result;
      };
      proto.shaderSource = function(shader, text){
        if (/^#define USE_SKINNING\b/m.test(text)) shaders.add(shader);
        return source.call(this, shader, text);
      };
      proto.attachShader = function(program, shader){
        if (shaders.has(shader)) rigs.add(program);
        return attach.call(this, program, shader);
      };
      proto.useProgram = function(program){
        rig = rigs.has(program);
        return use.call(this, program);
      };
      for (const name of ["drawElements","drawArrays"]) {
        const draw = proto[name];
        proto[name] = function(...args) {
          const ret = draw.apply(this,args);
          if (rig) { state.firstDraw ??= performance.now(); state.draws++; }
          return ret;
        };
      }
    }, parallel);
    await p.goto(new URL("/?view=first&place=003&prefetch=off", server.url).href);
    await p.waitForSelector("canvas[data-ready]");
    await p.waitForLoadState("networkidle");
    const sample = () => p.evaluate(() => ({
      ...window.record,
      avatar: document.querySelector("#scene").dataset.avatar,
      hero: performance.getEntriesByType("resource").filter(x=>x.name.includes("/assets/hero-")).map(x=>x.name.split("/").pop()),
      pose: JSON.parse(document.querySelector("#scene").dataset.pose),
      visible: document.visibilityState
    }));
    const before = await sample();
    assert.deepEqual(before.hero, []);
    assert.equal(before.draws, 0);
    assert.deepEqual(before.contexts, ["radar"]);
    await p.keyboard.press("v");
    await p.keyboard.down("w");
    try {
      await p.waitForFunction(() => window.record.draws > 0 && document.querySelector("#scene").dataset.avatar === "ready");
    } finally { await p.keyboard.up("w") }
    await p.waitForTimeout(550);
    const after = await sample();
    assert.equal(after.visible, "visible");
    assert.ok(after.pose[1] > before.pose[1]);
    assert.ok(after.hero.length > 0 && new Set(after.hero).size===after.hero.length);
    assert.ok(after.draws > 0);
    assert.deepEqual(after.contexts, ["radar","shadow"]);
    if (!parallel) assert.equal(after.parallel,false);
    await p.screenshot({path: join(out,parallel ? "normal.png" : "fallback.png")});
    await p.keyboard.press("v");
    await p.waitForTimeout(350);
    const hidden = await sample();
    await p.waitForTimeout(300);
    assert.equal((await sample()).draws, hidden.draws);
    await p.keyboard.press("v");
    await p.waitForFunction(n=>window.record.draws>n,hidden.draws);
    const resumed = await sample();
    assert.deepEqual(resumed.hero,after.hero);
    assert.deepEqual(resumed.contexts,after.contexts);
    assert.equal(resumed.mapPaints,0);
    await p.keyboard.press("m");
    await p.locator("#compact").waitFor({state:"visible"});
    // Visibility changes on keydown, but drawing happens on the next scene frame.
    await p.waitForFunction(()=>window.record.mapPaints>0);
    await p.keyboard.press("m");
    await p.locator("#compact").waitFor({state:"hidden"});
    const closed = await sample();
    await p.keyboard.press("m");
    await p.locator("#compact").waitFor({state:"visible"});
    await p.waitForFunction(n=>window.record.mapPaints>n, closed.mapPaints);
    const reopened = await sample();
    assert.deepEqual(reopened.contexts, ["radar","shadow","compact"]);
    assert.deepEqual(errors,[]);
    summary.push({parallel,before,after,hidden,resumed,closed,reopened,errors});
    writeFileSync(join(out,"summary.json"), JSON.stringify(summary,null,2)+"\n");
    console.log(parallel,after.parallel,after.firstDraw,after.draws,resumed.draws);
    await p.close();
  }
} finally { await browser.close(); server.stop(true) }
