import { chromium } from "@playwright/test";
import { readFileSync as read, mkdirSync, writeFileSync as write } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const out = resolve(process.env.SJTU_TEST_OUTPUT);
const sites = JSON.parse(read(resolve(out, "plan.json"), "utf8"));
const b = await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.setContent("<!doctype html><title>Minhang geometry test</title>");
  await p.addScriptTag({ path: resolve(out, "projection.js") });
  const filter = process.argv.slice(2);
  let n = 0,
    views = 0;
  for (const site of sites) {
    if (filter.length && !filter.includes(site.id)) continue;
    const here = resolve(out, site.id);
    mkdirSync(here, { recursive: true });
    const bytes = Buffer.concat(site.parts.map((i) => read(resolve(out, i + ".mesh"))));
    await p.evaluate((data) => window.attach(data), bytes.toString("base64"));
    const matrices = [];
    for (const { key, camera } of site.views) {
      const { png, ...info } = await p.evaluate((c) => window.project(c), camera);
      assert.equal(info.triangles, bytes.length / 40);
      matrices.push({ key, ...info });
      write(resolve(here, key + ".png"), Buffer.from(png, "base64"));
      ++views;
    }
    write(resolve(here, "matrices.json"), JSON.stringify(matrices));
    if (++n % 25 === 0 || filter.length) console.log("Rendered", site.dir, views);
    assert.deepEqual(errors, []);
  }
  console.log("Three.js,", b.version(), n, "locations,", views, "views");
} finally {
  await b.close();
}
