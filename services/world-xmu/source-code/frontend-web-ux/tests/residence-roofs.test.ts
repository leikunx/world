import { expect, test } from "bun:test";
import { Scene } from "three";
import roofs from "../../../data/survey/xmu-map/residence-roofs.json" with { type: "json" };
import { Campus } from "../src/pages/home/campus";
import { campusPlaces, walkStart } from "../src/pages/home/campus-index";
import { blockOutline } from "../src/pages/home/east-plan";
import { Game } from "../src/pages/home/game";
import { map, inside } from "../src/pages/home/geography";
import { hillsideCourts } from "../src/pages/home/hillside-courts";
import { guoguangFronts, hillsideLots } from "../src/pages/home/hillside-lots";
import { perimeter } from "../src/pages/home/perimeter";
import { terrainHeight } from "../src/pages/home/relief";
import { fixtures } from "./siming-coverage";

// The illustrated pin and the footprint can lie on different sides of a
// lane. A valid standing point alone cannot catch a swapped pair of roofs.
test("主校区每条居住记录与复核过的楼排、屋面和楼外落点一致", () => {
  const main = campusPlaces.filter(
    (p) => p.kind === "居住" && p.key.startsWith("b") && !/^(海滨|博士后)/.test(p.name),
  );
  expect(main).toHaveLength(105);
  expect(main.map((p) => p.key).sort()).toEqual(Object.keys(roofs).sort());
  const rows = fixtures();
  const game = new Game();
  perimeter(new Campus(new Scene(), game, false));
  const shared = new Map<string | number, string[]>();
  for (const p of main) {
    const k = roofs[p.key as keyof typeof roofs];
    const ring =
      typeof k === "number"
        ? map.buildings.find(([id]) => id === k)![2]
        : blockOutline(hillsideLots[k]!);
    const aliases = shared.get(k) ?? [];
    aliases.push(p.name);
    shared.set(k, aliases);
    expect(inside(ring, p.x, p.z), p.name).toBe(true);
    const { points } = rows.find((r) => r.key === p.key)!;
    expect(points).toHaveLength(5);
    for (const [x, z] of points) expect(inside(ring, x, z), p.name).toBe(true);
    const start = walkStart(p);
    expect(inside(ring, start.x, start.z), p.name).toBe(false);
    expect(game.solid(start.x, start.z, 0.64), p.name).toBe(false);
    if (!p.look) continue;
    const [u, v] = p.look;
    const distance = Math.hypot(u! - start.x, v! - start.z);
    // Trace up to the façade. The final few centimetres may belong to a sill.
    for (let i = 0; i < distance - 0.5; i += 0.14) {
      expect(
        game.solid(start.x + Math.sin(start.yaw) * i, start.z - Math.cos(start.yaw) * i, 0.34),
        p.name,
      ).toBe(false);
    }
  }
  expect(
    [...shared.values()]
      .filter((a) => a.length > 1)
      .map((a) => a.sort())
      .sort(),
  ).toEqual(
    [
      ["丰庭1", "丰庭6"],
      ["南光七", "南光六"],
    ].sort(),
  );
});

test("大南 4、丰庭 3、敬贤 5 的台阶接到门口，台地斜坡不会淹没门槛", () => {
  for (const high of [false, true]) {
    const c = new Campus(new Scene(), new Game(), high);
    c.place(17, 24, 1.3);
    c.lot = "previous";
    c.base = 7;
    c.rooftop = true;
    const finish = c.finishKey;
    hillsideCourts(c);
    expect([c.ox, c.oz, c.axis, c.lot, c.base, c.rooftop, c.finishKey]).toEqual([
      17,
      24,
      1.3,
      "previous",
      7,
      true,
      finish,
    ]);
    // Each hillside home has a single solid footprint. Guoguang has
    // three arcade fronts, split into four runs by the last porch.
    const homes = Object.values(hillsideLots);
    expect(c.game.obstacles).toHaveLength(homes.length + 4);
    expect(c.game.obstacles.every((o) => o.newFootprint)).toBe(true);
    for (const { id, front, dx, dz, bays } of guoguangFronts) {
      c.place(front[0], front[1], Math.atan2(-dz, dx));
      const bay = Math.hypot(dx, dz) / bays;
      for (let i = 0; i < bays; i++) {
        const p = c.project((i + 0.5 - bays / 2) * bay, 0.6);
        const porch = id === 459839525 && i >= 9 && i <= 11;
        expect(c.game.solid(p.x, p.z, 0.3), String(id)).toBe(!porch);
      }
    }
    for (const [key, [x, z, yaw, , depth]] of Object.entries(hillsideLots)) {
      c.place(x, z, yaw);
      expect(c.game.solid(x, z, 0.34), key).toBe(true);
      for (const u of [-1.15, 0, 1.15]) {
        const p = c.project(u, -depth / 2 - 0.51);
        const sill = c.game.walks!.sample(p.x, p.z)!;
        expect(sill.y - terrainHeight(p.x, p.z), key).toBeGreaterThan(0.055);
      }
      let prev: number | undefined;
      for (let i = 70; i >= 10; --i) {
        const p = c.project(0, -depth / 2 - i * 0.05);
        const h = Math.max(terrainHeight(p.x, p.z), c.game.walks!.sample(p.x, p.z)?.y ?? -Infinity);
        if (prev !== undefined) expect(Math.abs(h - prev), key).toBeLessThan(0.245);
        expect(c.game.solid(p.x, p.z, 0.34), key).toBe(false);
        prev = h;
      }
    }
  }
});
