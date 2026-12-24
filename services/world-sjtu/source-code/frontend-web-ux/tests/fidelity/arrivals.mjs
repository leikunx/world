// Exercise the actual directory, atlas and walk, with original production
// geometry and collision sampling. Do not inject avatar or camera coordinates.
import { chromium } from "@playwright/test";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { preview, visit, settle, state, capture } from "../site.mjs";
const root = fileURLToPath(new URL("../../../../", import.meta.url));
const places = JSON.parse(readFileSync(resolve(root, "data/places.json"), "utf8"));
const dataset = resolve(root, "test/dataset");
const plan = JSON.parse(readFileSync(resolve(dataset, "索引.json"), "utf8")).地点;
const { site, out, stop } = await preview();
assert(["127.0.0.1", "localhost"].includes(new URL(site).hostname));
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome" });
const focus = process.argv.slice(2);
const walk = process.env.PASS !== "atlas";
const atlas = process.env.PASS !== "walk";
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const summary = resolve(
  out,
  "arrivals" + (focus.length ? "-subset" : "") + (process.env.PASS ?? "") + ".jsonl",
);
writeFileSync(summary, "");
const error = [];
const issues = [];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
try {
  const p = await browser.newPage({ viewport: { width: 1060, height: 660 } });
  p.on("pageerror", (e) => error.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") error.push(m.text());
  });
  p.setDefaultTimeout(14000);
  const choose = async (id, key, button) => {
    await p.evaluate(
      ({ id, key, button }) => {
        const trigger = document.querySelector('button[aria-label="' + button + '"]');
        if (!trigger) throw Error(button);
        trigger.click();
        const dialog = document.querySelector("dialog[open]");
        const field = dialog.querySelector("input");
        field.value = id;
        field.dispatchEvent(new Event("input", { bubbles: true }));
        const matched = [...dialog.querySelectorAll("button.result")].find(
          (b) => b.dataset.place === key,
        );
        if (!matched) throw Error("No result for " + id + ", " + key);
        matched.click();
      },
      { id, key, button },
    );
  };
  const steps = async () => {
    // Use real key events. Observe progress before releasing even under load.
    const prev = await state(p);
    await p.keyboard.down("w");
    try {
      await p.waitForFunction(
        (a) => {
          const s = window.sjtuStats();
          return s.pace - a >= 0.135 || s.blocked;
        },
        prev.pace,
        { timeout: 4000 },
      );
    } finally {
      await p.keyboard.up("w");
    }
    await p.waitForFunction(() => window.sjtuStats().speed === 0);
    return state(p);
  };
  for (const kind of [atlas ? "atlas" : "", walk ? "walk" : ""].filter(Boolean)) {
    let n = 0;
    await visit(p, site, kind === "walk" ? "/" : "/sky-view");
    await settle(p);
    const memo = await p.evaluate(() => localStorage.getItem("world-sjtu:walk:v1"));
    for (const { 编号: id, 目录: folder, 优先级: priority } of plan) {
      if (focus.length && !focus.includes(id)) continue;
      const index = +id - 1,
        [key, , title, , , , , x, y, yaw] = places[index];
      const evidence = { id, kind, title };
      try {
        if (kind === "atlas") {
          const target = JSON.parse(readFileSync(resolve(dataset, folder, "地点.json"), "utf8"));
          await choose(id, key, "校园地点");
          await p.waitForFunction((n) => window.sjtuStats().selected === n, +id);
          await settle(p);
          const a = await state(p);
          await p.evaluate(() =>
            document
              .querySelector(
                'button[aria-label="' + (window.sjtuStats().white ? "全景沙盘" : "建筑白模") + '"]',
              )
              .click(),
          );
          await settle(p);
          const b = await state(p);
          assert.equal(b.selected, +id);
          const center = b.camera.split(",").map(Number);
          evidence.center = center;
          evidence.shift = Math.max(
            ...a.camera.split(",").map((v, i) => Math.abs(Number(v) - center[i])),
          );
          evidence.origin = target.位置;
          evidence.saved =
            (await p.evaluate(() => localStorage.getItem("world-sjtu:walk:v1"))) === memo;
          evidence.定位 = center.slice(0, 3).every((v, i) => Math.abs(v - target.位置[i]) < 0.01);
          evidence.切换 = evidence.shift <= 0.1 && a.white !== b.white && evidence.saved;
          assert(evidence.定位 && evidence.切换);
          if (priority === "P0") await capture(p, out, "atlas-" + id);
        } else {
          await choose(id, key, "选择地点");
          await p
            .locator('dialog[open] button[aria-label="传送至门口"]')
            .evaluate((b) => b.click());
          await p.waitForFunction(
            ([x, y]) => {
              const s = window.sjtuStats();
              return Math.hypot(s.x - x, s.y - y) < 0.012 && s.pace === 0;
            },
            [x, y],
          );
          await settle(p);
          const first = await state(p);
          evidence.origin = [first.x, first.y, first.feet, first.yaw];
          evidence.place = first.body.place;
          assert.equal(first.mode, "walk");
          assert(Math.abs(first.yaw - yaw) < 0.0001);
          assert(first.feet >= 0);
          if (priority === "P0") await capture(p, out, "entrance-" + id);
          const forward = await steps();
          await p.mouse.move(884, 303);
          await p.mouse.down();
          await p.mouse.move(186, 303);
          await p.mouse.up();
          const back = await steps();
          const turn = Math.abs(
            Math.atan2(Math.sin(back.yaw - first.yaw), Math.cos(back.yaw - first.yaw)),
          );
          evidence.travel = dist(first, forward);
          evidence.return = dist(forward, back);
          evidence.drift = dist(first, back);
          evidence.turn = turn;
          evidence.落地 =
            turn > 3.1 &&
            evidence.travel > 0.1 &&
            evidence.return > 0.1 &&
            back.feet >= 0 &&
            forward.feet >= 0 &&
            Math.abs(evidence.drift - Math.abs(evidence.return - evidence.travel)) < 0.04 &&
            !back.blocked &&
            !forward.blocked;
          assert(evidence.落地, JSON.stringify(evidence));
        }
        if (error.length) throw Error(error.splice(0).join(" "));
      } catch (e) {
        console.log("ISSUE", id, kind, String(e).slice(0, 230));
        evidence.error = String(e).slice(0, 600);
        issues.push({ id, kind });
        await capture(p, out, "error-" + kind + "-" + id).catch(() => {});
        if (issues.length > 15) throw e;
        await p.keyboard.up("w");
        await visit(p, site, kind === "walk" ? "/" : "/sky-view");
        await settle(p);
      }
      appendFileSync(summary, JSON.stringify(evidence) + "\n");
      if (++n % 20 === 0 || focus.length) console.log(kind, n, folder);
      // Give the tab an idle opportunity between consecutive loads.
      await pause(25);
    }
    console.log("Total", kind, n);
  }
  console.log("Checks with issues", issues);
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
  await stop();
}
