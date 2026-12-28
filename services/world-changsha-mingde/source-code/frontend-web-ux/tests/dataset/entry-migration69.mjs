// Supplement to the existing capture-reality and save compatibility suites.
// Each context starts with only a synthetic legacy save, at the old aperture,
// future upper lintel, intact west passage or the new entrance sight line.
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { clientDigest, digest } from "./client-digest.mjs";
const query = "south-entry-1";
if (process.argv[2] !== "--check") {
  const { createApp } = await import("../../../backend-service/index.ts");
  const { landscapeRevision, arcadeRevision } = await import("../../src/edition.ts");
  const [client, dir] = process.argv.slice(2);
  const editions = [
    { seed: 9, written: landscapeRevision, comparison: false },
    { seed: 8, written: arcadeRevision, comparison: true },
  ];
  const hash = clientDigest(client);
  assert.equal(hash, readFileSync(join(client, "../client.sha"), "utf8").trim());
  mkdirSync(dir);
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: await createApp(client) });
  try {
    const r = Bun.spawn(
      [
        "node",
        fileURLToPath(import.meta.url),
        "--check",
        server.url.href,
        dir,
        hash,
        JSON.stringify(editions),
      ],
      { stdout: "inherit", stderr: "inherit" },
    );
    process.exitCode = await r.exited;
    assert.equal(clientDigest(client), hash);
  } finally {
    server.stop(true);
  }
} else {
  const [, , , base, dir, hash, editions] = process.argv;
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  let records = [];
  const save = (name, data) => writeFileSync(join(dir, name), data, { flag: "wx" });
  const ready = async (page) => {
    await page.waitForFunction(
      () =>
        document.querySelector("#world[data-position][data-zones]") &&
        !document.querySelector("#boot") &&
        performance.getEntriesByName("mingde-interactive").length > 0,
      undefined,
      { timeout: 18000 },
    );
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    return page.evaluate(() => ({ ...document.querySelector("#world").dataset }));
  };
  try {
    for (const { seed, written, comparison } of JSON.parse(editions)) {
      const prefix = "world-changsha-mingde." + (comparison ? "ground8." : "");
      const previous = prefix + "walk.v1",
        next = prefix + query + ".walk.v1",
        suffix = comparison ? "&ground=8" : "";
      const url = base + "?view=first&prefetch=0" + suffix;
      for (const [key, x, z, h, migrate, yaw = 0, pitch = 0] of [
        ["walk", 107, -73.6, 0, true, 0.4, -0.2],
        ["fly", 120.825, -71.15, 5.5, comparison, 0.4, -0.2],
        ["west", 73, -84.2, 0, false, 1.57],
        ["outside", 120.825, -61.5, 0, false, 0, 0.13],
        ["door", 120.825, -69, 0, false],
        ["aisle", 120.825, -77.75, 0, false],
        ["lookout", 120.825, -81, 0, false, 3.1415],
      ]) {
        const id = "g" + seed + "-" + key;
        const raw = JSON.stringify({
          v: 1,
          layout: 6,
          landscape: seed,
          x,
          z,
          yaw,
          pitch,
          altitude: h,
          rise: 0,
          flying: h > 0,
          dusk: false,
          visited: ["library"],
        });
        const ctx = await browser.newContext({
          viewport: { width: 1280, height: 720 },
          locale: "zh-CN",
          deviceScaleFactor: 1,
          storageState: {
            cookies: [],
            origins: [
              { origin: new URL(base).origin, localStorage: [{ name: previous, value: raw }] },
            ],
          },
        });
        const page = await ctx.newPage(),
          errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("response", (r) => {
          if (r.status() >= 400) errors.push([r.status(), r.url().split("/").at(-1)]);
        });
        let report = {
          id,
          client: hash,
          old: [x, z, h],
          seedLandscape: seed,
          expectedLandscape: written,
          migrate,
          errors,
        };
        try {
          await page.goto(url + "&library=" + query, { waitUntil: "domcontentloaded" });
          const opened = await ready(page);
          const position = opened.position.split(",").map(Number);
          report.position = position;
          report.mode = opened.mode;
          report.heading = Number(opened.heading);
          const jump = Math.hypot(position[0] - x, position[1] - z, position[2] - h);
          report.jump = jump;
          const png = await page.screenshot({ path: join(dir, id + ".png") });
          report.sha = digest(png);
          assert.equal(opened.mode, h ? "flight" : "walk", id);
          if (key === "walk")
            assert(Math.sin(report.heading) > 0.75, "expected a view to the east");
          else assert(Math.abs(Math.sin(report.heading - yaw)) < 0.002, "unchanged gaze");
          assert(migrate ? jump > 0.01 && jump < 1 : jump <= 0.009, id + " displacement " + jump);
          // Trigger a normal save without moving the player, then check re-entry
          // through both URLs. No writes from the test after the initial state.
          await page.reload({ waitUntil: "domcontentloaded" });
          const restored = await ready(page);
          assert.equal(restored.position, opened.position);
          assert.equal(restored.mode, opened.mode);
          assert.equal(restored.heading, opened.heading);
          let state = await page.evaluate(
            ([a, b]) => [localStorage.getItem(a), localStorage.getItem(b)],
            [previous, next],
          );
          assert.equal(state[0], raw);
          if (!state[1]) {
            await page.keyboard.down("ArrowRight");
            try {
              await page.waitForFunction(
                (h) => document.querySelector("#world")?.dataset.heading !== h,
                restored.heading,
                { timeout: 2000 },
              );
            } finally {
              await page.keyboard.up("ArrowRight");
            }
            await page.reload({ waitUntil: "domcontentloaded" });
            const afterTurn = await ready(page);
            assert.equal(afterTurn.position, opened.position);
            state = await page.evaluate(
              ([a, b]) => [localStorage.getItem(a), localStorage.getItem(b)],
              [previous, next],
            );
          }
          report.separate = !!state[1];
          assert.equal(state[0], raw);
          const value = JSON.parse(state[1]);
          assert(value && value.libraryEntry === query);
          report.savedLandscape = value.landscape;
          assert.equal(value.landscape, written);
          assert.equal(value.flying, h > 0);
          assert(value.visited.includes("library"));
          await page.goto(url, { waitUntil: "domcontentloaded" });
          const legacy = await ready(page);
          const [u, v, w] = legacy.position.split(",").map(Number);
          report.legacy = [u, v, w];
          const expected = comparison ? [x, z, h] : position;
          assert(
            Math.hypot(u - expected[0], v - expected[1], w - expected[2]) < 0.01,
            "legacy unavailable",
          );
          assert.equal(legacy.mode, opened.mode, id);
          assert.deepEqual(errors, []);
          report.ok = true;
        } catch (e) {
          report.fail = String(e).slice(0, 225);
          report.ok = false;
        } finally {
          await ctx.close();
          save(id + ".json", JSON.stringify(report, null, 2));
          records.push(report);
          console.log(id, report.ok, report.position, report.mode, report.fail || "");
        }
      }
    }
  } finally {
    await browser.close();
    save("summary.json", JSON.stringify({ client: hash, records }, null, 2));
  }
  assert.equal(records.filter((x) => x.ok).length, 14);
}
