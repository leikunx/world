import { expect, test } from "bun:test";
import { Journey, neutral } from "../../src/journey";
import { Land, decode, Surface } from "../../src/land";
import { Navigation } from "../../src/navigation";
import { plantings } from "../../src/plantings";
import { bicycles, nanyangScreen, xuerenRail } from "../../src/site-plan";
import { distance, local } from "../../src/survey";

const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const settings = [517, 941, 1321, 9299911].map((seed) => {
  const flora = plantings(land, seed);
  return { seed, flora, nav: new Navigation(land, flora) };
});

test("056 the avenue trees stand behind the kerb beyond both sides of the paved apron", () => {
  for (const { flora, nav } of settings) {
    const strip = flora.filter(
      (p) => Math.abs(p.x) > 54 && Math.abs(p.x) < 131 && Math.abs(p.z - 140) < 6.1 && p.z > 140,
    );
    for (const s of [-1, 1]) {
      const planted = strip.filter((p) => p.x * s > 54 && p.species === "banyan");
      expect(planted.length).toBeGreaterThanOrEqual(7);
      for (const p of planted) {
        expect(p.z - 0.83).toBeGreaterThan(144.01);
        expect(land.at(p.x, p.z)).not.toBe(Surface.Asphalt);
        expect(nav.support(p.x, p.z, 0)).toBeNull();
      }
      for (let i = 56; i < 125; i += 0.26) {
        expect(nav.support(s * i, 143.12, 0)).toBe(0);
      }
    }
  }
});
test("119 and 120 keep the crossing open while stopping at the rail and screen", () => {
  for (const { nav } of settings) {
    const r = xuerenRail;
    for (let dx = 0; dx < (r.count - 1) * r.spacing; dx += 0.1) {
      expect(nav.support(r.x + dx, r.z, 0)).toBeNull();
      expect(nav.support(r.x + dx, r.z + 0.77, 0)).toBe(0);
    }
    for (const p of [nanyangScreen, { x: r.x + 0.53 * r.spacing, z: r.z }]) {
      expect(land.at(p.x, p.z)).not.toBe(Surface.Asphalt);
      expect(nav.support(p.x, p.z, 0)).toBeNull();
      const j = new Journey(nav);
      const start = { x: p.x, z: 138.1 };
      expect(j.moveTo(start)).toBe(true);
      j.look(-j.eye.yaw, 0);
      for (let k = 0; k < 100; k++) j.tick({ ...neutral(), forward: 1 });
      expect(j.eye.z).toBeGreaterThan(p.z + 0.35);
      expect(j.eye.z).toBeLessThan(p.z + 0.88);
      const stopped = j.eye.z;
      for (let k = 0; k < 39; k++) j.tick({ ...neutral(), forward: -1 });
      expect(j.eye.z - stopped).toBeGreaterThan(1.5);
    }
    for (const x of [195, 195 - 11.6, 195 + 11.6, -204, -204 - 11.6, -204 + 11.6]) {
      for (let z = 135.18; z <= 144.18; z += 0.18) expect(nav.support(x, z, 0)).toBe(0);
    }
  }
});
test("071 the zebra crossing runs onto a continuous walk between the two bicycle stands", () => {
  const parked = bicycles.filter((p) => p.x > 823 && p.x < 832 && p.z < -153);
  for (const s of [-1, 1])
    expect(parked.filter((p) => s * (p.z + 167) > 0).length).toBeGreaterThanOrEqual(4);
  for (const p of parked)
    for (const t of [-0.825, 0, 0.825]) {
      const q = local(p, 0, t);
      expect(land.at(q.x, q.z)).toBe(Surface.Plaza);
    }
  for (const { nav } of settings) {
    const start = { x: 810.7, z: -168.8 },
      end = { x: 838.22, z: -167.43 };
    const j = new Journey(nav);
    expect(j.moveTo(start)).toBe(true);
    const seen = new Set<number>();
    for (const target of [end, start]) {
      let n = 0;
      while (distance(j.eye, target) > 0.14 && ++n < 530) {
        j.look(Math.atan2(target.x - j.eye.x, j.eye.z - target.z) - j.eye.yaw, 0);
        j.tick({ ...neutral(), forward: 1 });
        expect(j.feet).toBe(0);
        seen.add(land.at(j.eye.x, j.eye.z));
      }
      expect(distance(j.eye, target)).toBeLessThanOrEqual(0.14);
    }
    expect([...seen].sort()).toEqual([Surface.Plaza, Surface.Asphalt]);
  }
});

test("the 75 version's valid ground positions can be recovered at new street furniture, only once", async () => {
  const { nav } = settings[0]!;
  const j = new Journey(nav);
  const parked = bicycles.filter((p) => p.x > 823 && p.x < 832 && p.z < -153);
  for (const p of [nanyangScreen, xuerenRail, ...parked]) {
    const old = {
      v: 1,
      groundRevision: 2,
      x: p.x,
      z: p.z,
      y: 0,
      yaw: 0.64,
      pitch: 0.32,
      mode: "walk",
      dusk: true,
      sound: true,
      best: 64.2,
      stamps: ["gate"],
      trail: 1,
    };
    expect(j.restore(JSON.stringify(old))).toBe(false);
    expect(await j.restorePosition(JSON.stringify({ ...old, groundRevision: 3 }))).toBe(false);
    expect(await j.restorePosition(JSON.stringify(old))).toBe(true);
    expect(distance(j.eye, p)).toBeLessThanOrEqual(2.251);
    expect(j.feet).toBe(0);
    expect(land.water(j.eye.x, j.eye.z)).toBe(false);
    const check = new Journey(nav);
    expect(check.restore(j.serialize())).toBe(true);
    expect(check.serialize()).toEqual(j.serialize());
    expect(JSON.parse(check.serialize())).toMatchObject({
      groundRevision: 3,
      best: 64.2,
      sound: true,
      trail: 1,
      stamps: ["gate"],
    });
  }
});
