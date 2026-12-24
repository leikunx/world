import { test, expect } from "@playwright/test";
import { lingyunStations } from "../src/pages/home/lingyun-bore";

test("the upper walk clears the entire kerb in either direction and never drops to Furong", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForFunction(
    () =>
      window.game &&
      performance.getEntriesByName("xmu-playable").length &&
      document.querySelector<HTMLCanvasElement>("#world")!.dataset.buildings === "ready",
    null,
    { timeout: 60000 },
  );
  for (const side of [-1, 1]) {
    const line = lingyunStations().map((r) => ({
      x: r.x + side * 3.47 * r.nx,
      z: r.z + side * 3.47 * r.nz,
    }));
    if (side === 1) line.reverse();
    const result = await page.evaluate((points) => {
      const g = window.game;
      if (!g.teleport(points[0]!)) throw Error("walkway entry");
      const start = g.height;
      let length = 0,
        step = 0;
      for (const p of points) {
        for (let i = 0; i < 96; i++) {
          const dx = p.x - g.player.x,
            dz = p.z - g.player.z;
          if (Math.hypot(dx, dz) < 0.14) break;
          const height = g.height,
            x = g.player.x,
            z = g.player.z;
          g.view = 0;
          g.tick(1 / 60, dx, -dz, true, false);
          if (g.underground) throw Error("fell through at the crossing");
          length += Math.hypot(g.player.x - x, g.player.z - z);
          step = Math.max(step, Math.abs(g.height - height));
        }
        if (Math.hypot(p.x - g.player.x, p.z - g.player.z) > 0.16)
          throw Error("kerb: " + JSON.stringify({ p, at: g.player }));
      }
      return { step, length, climb: g.height - start };
    }, line);
    expect(result.length).toBeGreaterThan(105);
    expect(result.step).toBeLessThan(0.055);
    expect(result.climb * side).toBeGreaterThan(3.2);
  }
});

test("takeoff stays outside, the pilot lands above the bore and can take off again", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForFunction(
    () =>
      window.game &&
      document.querySelector<HTMLCanvasElement>("#world")!.dataset.buildings === "ready",
    null,
    { timeout: 60000 },
  );
  const result = await page.evaluate(() => {
    const g = window.game;
    if (!g.teleport({ x: 194.83, z: -98 })) throw Error("tunnel entry");
    const ground = g.height;
    const denied = g.toggleFlight();
    if (!g.teleport({ x: 188.85, z: -39.2 })) throw Error("open road");
    g.toggleFlight();
    const tick = () => g.tick(1 / 60, 0, 0, false, false);
    for (let i = 0; i < 430; i++) tick();
    if (!g.flying) throw Error("takeoff");
    g.player.x = 194.83;
    g.player.z = -98;
    for (let i = 0; i < 4; i++) tick();
    const target = g.toggleFlight();
    for (let i = 0; i < 700 && g.flying; i++) tick();
    const landed = { roof: g.onRoof, delta: g.height - ground };
    const up = g.toggleFlight();
    return { denied, target, landed, up, flying: g.flying };
  });
  expect(result.denied).toContain("走出隧道");
  expect(result.landed.roof).toBe(true);
  expect(result.landed.delta).toBeGreaterThan(6);
  expect(result.flying).toBe(true);
});
