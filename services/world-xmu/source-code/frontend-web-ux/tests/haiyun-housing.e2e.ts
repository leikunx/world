import { test, expect } from "@playwright/test";
import { map } from "../src/pages/home/geography";

const ways = [127162568, 479151596, 479151597, 479151598];
const streets = ways.map((id) => {
  const [, width, , road] = map.roads.find(([source]) => source === id)!;
  // Begin at the fork inside the apartment precinct. The streets
  // through these courts continue up to the northern sports grounds.
  const start = id === 127162568 ? road.findIndex(([x, z]) => x === 1161.2 && z === -425.8) : 0;
  if (start < 0 || start + 1 >= road.length) throw Error("Missing residential junction");
  return { id, width, points: road.slice(start) };
});

for (const mobile of [false, true]) {
  test.describe(mobile ? "touch" : "desktop", () => {
    test.use(
      mobile
        ? {
            isMobile: true,
            hasTouch: true,
            viewport: { width: 390, height: 844 },
            deviceScaleFactor: 3,
          }
        : {},
    );
    test("student residences leave the bends and both travel lanes clear", async ({ page }) => {
      await page.goto("/?place=" + encodeURIComponent("海韵北区教工住宅") + "&angle=5");
      await expect(page.locator("#caption")).toContainText("5 / 5");
      await expect(
        page.locator("#placeStudy option").filter({ hasText: /海韵北区.*住宅$/ }),
      ).toHaveCount(1);
      await page.locator("#visitSite").click();
      await expect(page.locator("#hud")).toBeVisible();
      const complete = await page.evaluate((routes) => {
        const g = window.game;
        let complete = 0;
        for (const { id, points, width } of routes) {
          // Include level streets and the inside of each bend. A test of
          // only the grades or centreline missed balconies over the road.
          for (let i = 1; i < points.length; i++) {
            const [x, z] = points[i - 1]!,
              [u, v] = points[i]!;
            const d = Math.hypot(u - x, v - z);
            const n = Math.ceil(d * 2);
            for (let j = 0; j <= n; j++) {
              const a = x + ((u - x) * j) / n,
                b = z + ((v - z) * j) / n;
              for (let offset = 1 - width / 2; offset <= width / 2 - 1; offset++) {
                const px = a + (offset * (v - z)) / d,
                  pz = b - (offset * (u - x)) / d;
                if (g.solid(px, pz, 0.52)) throw Error("Narrow road " + id + " near " + [px, pz]);
              }
            }
          }
          for (const road of [points, points.slice().reverse()]) {
            const [x, z] = road[0]!,
              [u, v] = road[1]!;
            g.reset();
            g.interact();
            if (!g.driving || !g.teleport({ x, z }, Math.atan2(u - x, z - v)))
              throw Error("Car start " + id);
            for (const [a, b] of road.slice(1)) {
              for (let i = 0; i < 4000; i++) {
                const dx = a - g.car.x,
                  dz = b - g.car.z;
                if (Math.hypot(dx, dz) <= 2.9) break;
                const turn = Math.atan2(dx, -dz) - g.car.yaw;
                g.tick(
                  1 / 60,
                  Math.max(-1, Math.min(1, Math.atan2(Math.sin(turn), Math.cos(turn)) * 4)),
                  g.speed < 5 ? 1 : 0,
                  false,
                  false,
                );
              }
              if (!g.driving || Math.hypot(a - g.car.x, b - g.car.z) > 2.9)
                throw Error("Drive blocked on " + id + " near " + [g.car.x, g.car.z]);
            }
            complete++;
          }
        }
        return complete;
      }, streets);
      expect(complete).toBe(8);
    });
  });
}

test("海韵门内红砖步道旁的灰色道路上不种树，步行可以来回穿行", async ({ page }) => {
  await page.goto("/?scene=haiyun-courts&quality=high");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready");
  await page.locator("#visitSite").click();
  await expect(page.locator("#hud")).toBeVisible();
  const result = await page.evaluate(() => {
    const g = window.game,
      c = Math.cos(-0.046),
      s = Math.sin(-0.046);
    const point = (u: number, v: number) => ({
      x: 1167.48 + c * u + s * v,
      z: -367 - s * u + c * v,
    });
    for (let v = -12.9; v < 19; v += 0.32)
      for (let u = -3; u <= 3; u += 0.32) {
        const { x, z } = point(u, v);
        if (g.solid(x, z, 0.49)) throw Error("Drive obstruction " + [x, z]);
      }
    const start = point(0, 18);
    if (!g.walkTo(start, 0)) throw Error("Cannot start inside Haiyun");
    const errors = [];
    for (const v of [-12.9, 18]) {
      const end = point(0, v);
      for (let step = 0; step < 900; step++) {
        const dx = end.x - g.player.x,
          dz = end.z - g.player.z;
        if (Math.hypot(dx, dz) < 0.12) break;
        g.tick(1 / 60, dx, -dz, false, false);
      }
      errors.push(Math.hypot(end.x - g.player.x, end.z - g.player.z));
    }
    return errors;
  });
  expect(Math.max(...result)).toBeLessThan(0.15);
});
