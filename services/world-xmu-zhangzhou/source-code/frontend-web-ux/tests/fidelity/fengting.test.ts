import { groundGeometry } from "../../src/ground-geometry";
import { expect, test } from "bun:test";
import panels from "../../../../data/survey/fengting-plates.json";
import arcade from "../../../../data/survey/central-arcade.json";
import { Land, Surface, decode, forkBank } from "../../src/land";
import { Journey, neutral } from "../../src/journey";
import { Navigation } from "../../src/navigation";
import { plantings } from "../../src/plantings";
import { distance, local, wings, type Point } from "../../src/survey";

const shop = wings.find((w) => w.id === "fengting-6")!;
const ground = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const scenes = [517, 941, 1321, 2351].map((s) => new Navigation(ground, plantings(ground, s)));
const at = (x: number, z: number) => local(shop, x, z);

// Supplemental checks on the photographed branch only. Do not redirect
// the original trajectories targeting the two unlabelled detached blocks.
function walk(nav: Navigation, points: Point[]) {
  const actor = new Journey(nav);
  expect(actor.moveTo(points[0]!)).toBe(true);
  for (const target of [...points.slice(1), ...points.slice(0, -1).reverse()]) {
    for (let n = 0; n < 1250 && distance(actor.eye, target) > 0.106; n++) {
      actor.look(Math.atan2(target.x - actor.eye.x, actor.eye.z - target.z) - actor.eye.yaw, 0);
      actor.tick({ ...neutral(), forward: 1 });
      expect(actor.feet).toBeCloseTo(ground.elevation(actor.eye.x, actor.eye.z), 3);
    }
    expect(distance(actor.eye, target), JSON.stringify([target, actor.eye])).toBeLessThan(0.11);
    const replay = new Journey(nav);
    expect(replay.restore(actor.serialize())).toBe(true);
    expect(distance(replay.eye, actor.eye)).toBeLessThan(0.005);
  }
}

test("ZCC: the shaded shop lane is continuous from Ziqiang to Zijin, with a return to the door", () => {
  for (const nav of scenes) {
    walk(nav, [
      { x: 389, z: -352 },
      at(-26, 15.9),
      at(-9, 15.9),
      at(0, 15.9),
      at(17, 15.9),
      { x: 424, z: -285 },
    ]);
    walk(nav, [at(0, 15.9), at(0, 7.39), at(-1.52, 7.39), at(-1.52, 10.52)]);
  }
});
test("022: two steel posts under a short awning, no ghost canopy across the barred side windows", async () => {
  const posts = arcade.steel0.filter((a) => a[4] === 2.78);
  expect(posts).toHaveLength(2);
  for (const nav of scenes) {
    for (const [x, , z] of posts) {
      const p = at(x!, z!);
      expect(nav.support(p.x, p.z, 0)).toBeNull();
      expect(nav.cameraClear(p.x, 1.58, p.z)).toBe(false);
      const previous = new Journey(nav);
      expect(
        await previous.restorePosition(
          JSON.stringify({
            v: 1,
            groundRevision: 2,
            x: p.x,
            z: p.z,
            y: 0,
            pitch: 0.247,
            yaw: 0.3,
            dusk: true,
            sound: true,
            mode: "walk",
            best: 0,
            stamps: ["gate"],
            trail: 1,
          }),
        ),
      ).toBe(true);
      expect(distance(previous.eye, p)).toBeLessThan(0.751);
      expect(previous.stamps.has("gate")).toBe(true);
    }
    for (const sign of [-1, 1]) {
      const clear = at(sign * 5.2, 7.73),
        covered = at(sign * 1.77, 7.73);
      expect(nav.cameraClear(clear.x, 2.846, clear.z)).toBe(true);
      expect(nav.cameraClear(covered.x, 2.846, covered.z)).toBe(false);
      expect(nav.support(covered.x, covered.z, 0)).toBe(0);
    }
  }
});
test("130–131: the two legible numbers have separate outlines inside their own rims", () => {
  expect(panels["130"].enamel1).not.toEqual(panels["131"].enamel1);
  for (const plate of Object.values(panels)) {
    expect(plate.plaque0).toHaveLength(1);
    const [, , depth, w, h, thickness] = plate.plaque0[0]!;
    for (const [x, y, z, b, d, , , slope] of plate.enamel1) {
      const dx = Math.abs(Math.cos(slope!) * b!) + Math.abs(Math.sin(slope!) * d!);
      const dy = Math.abs(Math.sin(slope!) * b!) + Math.abs(Math.cos(slope!) * d!);
      expect(2 * Math.abs(x!) + dx).toBeLessThan(w!);
      expect(2 * Math.abs(y! - h! * 0.5) + dy).toBeLessThan(h!);
      expect(z!).toBeGreaterThan(depth! + thickness! * 0.5);
    }
  }
});
test("131: a short bank above the avenue leaves the walkway and both turns usable", () => {
  expect(ground.at(576, -378)).toBe(Surface.Grass);
  expect(ground.elevation(576, -378)).toBeGreaterThan(0.3);
  for (const nav of scenes) {
    const fork = { x: 575, z: -382 };
    walk(nav, [
      { x: 558, z: -369 },
      { x: 563, z: -374 },
      { x: 570, z: -378 },
      fork,
      { x: 578, z: -384 },
      { x: 588, z: -388 },
    ]);
    walk(nav, [fork, { x: 581, z: -377 }, { x: 589, z: -376 }]);
  }
});

// J23-28. Retain the original branch and lawn assertions above. Verify
// that both the atlas and the walking mesh agree with the actual support.
test("131: watertight grass inset, both paths and the avenue kept level", () => {
  const g = groundGeometry(ground);
  const atlas = groundGeometry(ground, true);
  const p = g.getAttribute("position"),
    map = atlas.getAttribute("position");
  const index = g.getIndex()!,
    edges = new Set<number>();
  const bank = forkBank;
  const inPatch = (i: number) =>
    p.getX(i) >= bank.x &&
    p.getX(i) <= bank.x + bank.step * bank.columns &&
    p.getZ(i) >= bank.z &&
    p.getZ(i) <= bank.z + bank.step * bank.rows;
  let samples = 0,
    high = 0,
    raised = 0;
  for (let i = 0; i < index.count; i += 3) {
    const u = index.getX(i),
      v = index.getX(i + 1),
      w = index.getX(i + 2);
    if (!inPatch(u) && !inPatch(v) && !inPatch(w)) continue;
    for (const [a, b] of [
      [u, v],
      [v, w],
      [w, u],
    ] as const) {
      if (!inPatch(a) && !inPatch(b)) continue;
      if (!edges.delete(b * p.count + a)) edges.add(a * p.count + b);
      expect(map.getY(a)).toBeCloseTo(p.getY(a) - 0.08, 5);
    }
    const x = (p.getX(u) + p.getX(v) + p.getX(w)) / 3,
      z = (p.getZ(u) + p.getZ(v) + p.getZ(w)) / 3;
    const y = (p.getY(u) + p.getY(v) + p.getY(w)) / 3;
    high = Math.max(high, y);
    expect(ground.ground(x, z)).toBeCloseTo(y, 5);
    if (y > 0) {
      expect(ground.at(x, z)).toBe(Surface.Grass);
      raised++;
    }
    samples++;
  }
  expect(edges.size).toBe(0);
  expect(samples).toBeGreaterThan(3072);
  expect(raised).toBeGreaterThan(120);
  expect(high).toBeGreaterThan(1);
  g.dispose();
  atlas.dispose();
});

test("131: five young trees on the bank share their supports with the rendered stakes; old saves recover locally", async () => {
  for (const seed of [517, 941, 1321, 9299911]) {
    const flora = plantings(ground, seed);
    const nav = new Navigation(ground, flora);
    const saplings = flora.filter((p) => p.stakes);
    expect(saplings).toHaveLength(5);
    for (const p of saplings) {
      expect(ground.at(p.x, p.z)).toBe(Surface.Grass);
      expect(p.y).toBe(ground.ground(p.x, p.z));
      expect(p.height).toBeLessThan(5);
      expect(nav.support(p.x, p.z, p.y)).toBeNull();
      for (let i = 0; i < 3; i++) {
        const q = local({ ...p, yaw: p.direction + (Math.PI * 2 * i) / 3 }, 0, 0.437);
        expect(nav.support(q.x, q.z, ground.ground(q.x, q.z))).toBeNull();
      }
    }
    const q = { x: 576, z: -378 };
    const record = {
      v: 1,
      groundRevision: 2,
      ...q,
      y: 0,
      dusk: true,
      sound: true,
      mode: "walk",
      yaw: 0.64,
      pitch: 0.32,
      best: 64.2,
      stamps: ["gate"],
      trail: 1,
    };
    const player = new Journey(nav);
    expect(await player.restorePosition(JSON.stringify(record))).toBe(true);
    expect(distance(player.eye, q)).toBeLessThan(1.51);
    expect(player.stamps.has("gate") && player.sound && player.dusk).toBe(true);
    expect(new Journey(nav).restore(player.serialize())).toBe(true);
    expect(await player.restorePosition(JSON.stringify({ ...record, y: 5 }))).toBe(false);
  }
});
