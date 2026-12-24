// R01 by keyboard and mouse. The checks read coordinates but never set the
// player pose. This walk uses neither the path router nor the guided tour.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { preview, visit, settle, state, capture } from "./site.mjs";

const { site, out, stop } = await preview();
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome" });
const points = [
  [-353.34, -592.33],
  [-353.38, -584.85],
  [-365.9, -551.1],
  [-380.4, -488.2],
  [-373.7, -483.6],
  [-375.2, -459],
  [-380.5, -413],
  [-398, -416],
  [-405.4, -413.8],
  [-420, -425],
  [-448, -371],
];
const distance = (p, [x, y]) => Math.hypot(x - p.x, y - p.y);
const wrap = (t) => Math.atan2(Math.sin(t), Math.cos(t));
const records = [];
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  if (site.startsWith("https:"))
    await p.addInitScript(() => Object.defineProperty(navigator, "doNotTrack", { value: "1" }));
  await visit(p, site, "/");
  await settle(p);
  await p.waitForFunction(() => document.body.dataset.actor === "changfeng");
  const turn = async (yaw) => {
    for (let i = 0; i < 4; i++) {
      const a = await state(p);
      const radians = wrap(yaw - a.yaw);
      if (Math.abs(radians) < 0.002) break;
      const dx = -radians / 0.0045;
      await p.mouse.move(640 - dx / 2, 381);
      await p.mouse.down();
      await p.mouse.move(640 + dx / 2, 381);
      await p.mouse.up();
    }
    assert(Math.abs(wrap(yaw - (await state(p)).yaw)) < 0.021);
  };
  const checkpoints = new Set([0, 2, 3, 6, 9, 10]);
  console.log("Walk", site, out);
  for (const back of [false, true]) {
    const trip = back ? [...points].reverse() : points;
    const start = await state(p);
    assert(distance(start, trip[0]) < 0.5);
    for (let i = 1; i < trip.length; i++) {
      const target = trip[i];
      const before = await state(p);
      const length = distance(before, target);
      const stops = [];
      let left = length;
      for (let adjustment = 0; adjustment < 4 && left > 0.44; adjustment++) {
        const at = await state(p);
        const yaw = Math.atan2(target[0] - at.x, target[1] - at.y);
        await turn(yaw);
        const fast = left > 8;
        if (fast) await p.keyboard.down("Shift");
        await p.keyboard.down("w");
        let signal;
        try {
          signal = await p.waitForFunction(
            ({ x, y, yaw }) => {
              const a = window.sjtuStats();
              const left = (x - a.x) * Math.sin(yaw) + (y - a.y) * Math.cos(yaw);
              if (a.blocked || left < 0.16)
                return { blocked: a.blocked, left, pace: a.pace, at: performance.now() };
            },
            { x: target[0], y: target[1], yaw },
            { timeout: Math.max(12000, 1000 * left + 5000) },
          );
        } finally {
          // Release before reading the signal. Keeping W down for another
          // browser round trip can carry a runner past a short corner.
          await p.keyboard.up("w");
          if (fast) await p.keyboard.up("Shift");
        }
        const stopped = await p.waitForFunction(() => {
          const a = window.sjtuStats();
          if (a.speed === 0) return { pace: a.pace, at: performance.now() };
        });
        const [crossed, halt] = await Promise.all([signal.jsonValue(), stopped.jsonValue()]);
        await Promise.all([signal.dispose(), stopped.dispose()]);
        left = distance(await state(p), target);
        stops.push({
          blocked: crossed.blocked,
          left: crossed.left,
          afterTarget: halt.pace - crossed.pace,
          untilStillMs: halt.at - crossed.at,
          error: left,
        });
      }
      const a = await state(p);
      const index = back ? points.length - i - 1 : i;
      const item = {
        back,
        index,
        x: a.x,
        y: a.y,
        feet: a.feet,
        pace: a.pace,
        place: a.body.place,
        actor: a.body.actor,
        blocked: a.blocked,
        error: left,
        direct: length,
        travelled: a.pace - before.pace,
        stops,
      };
      records.push(item);
      console.log(JSON.stringify(item));
      assert(left < 0.45 && a.feet >= 0 && a.feet < 1.3);
      assert(!a.tour && !a.route && !a.blocked);
      assert(
        Math.abs(a.pace - before.pace - length) < 1.65,
        `At ${target}, travelled ${item.travelled} m for ${length} m. Stops ${JSON.stringify(stops)}`,
      );
      if (checkpoints.has(index))
        await capture(p, out, "manual-" + (back ? "in" : "out") + "-" + index);
    }
    await settle(p);
    const end = await state(p);
    assert.equal(end.body.place, back ? "gate" : "lake");
    assert(end.pace - start.pace > 276 && end.pace - start.pace < 310);
    console.log("R01", back ? "return" : "outbound", end.pace - start.pace, "m");
  }
  const stopAt = await state(p);
  await p.reload({ waitUntil: "commit" });
  await settle(p);
  assert(distance(await state(p), [stopAt.x, stopAt.y]) < 0.02);
  assert(
    !(await p.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .some((e) => /\/(tour|walkways|paths|network)-/.test(e.name)),
    )),
  );
  assert.deepEqual(errors, []);
  console.log("No navigation data, no teleportation, final save recovered.");
} finally {
  writeFileSync(resolve(out, "footpath.json"), JSON.stringify(records, null, 2));
  await browser.close();
  await stop();
}
