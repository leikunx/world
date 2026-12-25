import { test, expect } from "bun:test";
import { Land, Surface, decode } from "../../src/land";
import { Navigation } from "../../src/navigation";
import { plantings } from "../../src/plantings";
import { courts, archery, courtFinish, pickle } from "../../src/sports-sites";
import { distance, local, type Point } from "../../src/survey";
import { Journey, neutral } from "../../src/journey";

const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const worlds = [517, 941].map((seed) => new Navigation(land, plantings(land, seed)));
const blue = courts.filter((c) => c.kind === "pickleball");
// Physical regression only. Do not substitute these paths for the
// original 029/030/032 trajectories in the outdoor acceptance roster.
function cross(nav: Navigation, path: Point[]) {
  const j = new Journey(nav);
  expect(j.moveTo(path[0]!)).toBe(true);
  for (const end of [...path.slice(1), ...path.slice(0, -1).reverse()]) {
    let frames = 0;
    while (distance(j.eye, end) > 0.12 && ++frames < 1300) {
      j.look(Math.atan2(end.x - j.eye.x, j.eye.z - end.z) - j.eye.yaw, 0);
      j.tick({ ...neutral(), forward: 1 });
      expect(j.feet).toBe(0);
    }
    expect(
      distance(j.eye, end),
      JSON.stringify({ end, stop: [j.eye.x, j.eye.z] }),
    ).toBeLessThanOrEqual(0.12);
  }
}
test("030 each of three banks admits entry at both ends without crossing a net", () => {
  expect(blue).toHaveLength(15);
  expect(courts.filter((c) => c.kind === "basket" && c.x > 620)).toHaveLength(3);
  const lanes = [...new Set(blue.map((c) => c.x))];
  expect(lanes).toHaveLength(3);
  for (const nav of worlds) {
    for (const x of lanes) {
      expect(blue.filter((c) => c.x === x)).toHaveLength(5);
      for (const side of [-1, 1])
        cross(nav, [
          { x: x + side * 6, z: -155.7 },
          { x: x + side * 6, z: -105.2 },
        ]);
    }
    for (const c of blue) {
      expect(land.at(c.x, c.z)).toBe(Surface.Tennis);
      for (const v of [-pickle.post, 0, pickle.post]) {
        expect(nav.support(c.x, c.z + v)).toBeNull();
        expect(nav.cameraClear(c.x, 0.71, c.z + v)).toBe(false);
        expect(nav.cameraClear(c.x, 1.65, c.z + v)).toBe(true);
      }
      expect(nav.support(c.x, c.z + pickle.post + 1)).toBe(0);
    }
  }
});
test("030 revised net and 032 screen recover prior saves only at the old elevation", async () => {
  for (const nav of worlds)
    for (const { x, z } of [blue[1]!, { x: 643.5, z: -130 }, { x: 413.5, z: -143 }]) {
      const raw = {
        v: 1,
        groundRevision: 2,
        x,
        y: 0,
        z,
        yaw: 1.2,
        pitch: 0.1,
        mode: "walk",
        best: 268.56,
        trail: 1,
        stamps: ["gate"],
        dusk: true,
        sound: true,
      };
      const j = new Journey(nav);
      expect(j.restore(JSON.stringify(raw))).toBe(false);
      expect(await j.restorePosition(JSON.stringify({ ...raw, y: 1.4 }))).toBe(false);
      expect(await j.restorePosition(JSON.stringify({ ...raw, groundRevision: 3 }))).toBe(false);
      expect(await j.restorePosition(JSON.stringify(raw))).toBe(true);
      expect(distance(j.eye, raw)).toBeLessThan(1.51);
      const k = new Journey(nav);
      expect(k.restore(j.serialize())).toBe(true);
      expect(k.feet).toBe(0);
      expect(k.best).toBe(268.56);
      expect(k.stamps.has("gate")).toBe(true);
      expect(k.sound && k.dusk).toBeTruthy();
    }
});
test("032 keep all three court finishes and both directions through the dividing gates", () => {
  const tennis = courts.filter((c) => c.kind === "tennis");
  expect(tennis).toHaveLength(8);
  expect(tennis.filter((c) => courtFinish(c) === "blue-tennis")).toHaveLength(3);
  expect(tennis.filter((c) => courtFinish(c) === "hall-tennis")).toHaveLength(2);
  expect(tennis.filter((c) => courtFinish(c) === "tennis")).toHaveLength(3);
  for (const nav of worlds) {
    for (const x of [397.1, 429.9])
      cross(nav, [
        { x, z: -184.9 },
        { x, z: -177.97 },
      ]);
    cross(nav, [
      { x: 403, z: -153 },
      { x: 423, z: -153 },
    ]);
    expect(nav.support(413.5, -161.1)).toBeNull();
    expect(nav.support(423, -181)).toBeNull();
  }
});
test("029 open practice side has clearance below the canopy and a solid backstop", () => {
  expect(courts.filter((c) => c.kind === "volley" && c.x > 0)).toHaveLength(8);
  for (const nav of worlds) {
    const q = (u: number, v: number) => local(archery, u, v);
    cross(nav, [q(1, 11.3), q(1, 4), q(1, -6.8)]);
    for (let i = -5; i <= 5; i++) {
      const p = q(i * 3.8, 7.65);
      expect(nav.support(p.x, p.z)).toBeNull();
    }
    const roof = q(6, 6.4);
    expect(nav.cameraClear(roof.x, 3.2, roof.z)).toBe(false);
    expect(nav.cameraClear(roof.x, 1.7, roof.z)).toBe(true);
    for (let i = -20; i <= 20; i++) {
      const p = q(i, -7.98);
      expect(nav.support(p.x, p.z)).toBeNull();
    }
  }
});
