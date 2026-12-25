import { expect, test } from "bun:test";
import hall from "../../../../data/survey/sports-hall.json";
import { Journey, neutral } from "../../src/journey";
import { Land, decode } from "../../src/land";
import { Navigation } from "../../src/navigation";
import { plantings } from "../../src/plantings";
import { distance, local, toLocal, wings } from "../../src/survey";

const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const navs = [517, 941, 1321, 9299911].map((seed) => new Navigation(land, plantings(land, seed)));
const gym = wings.find((w) => w.id === "gym-1")!;
const at = (x: number, z: number) => local(gym, x, z);

// The A photographs determine which edges curve and how many columns are
// visible on the court side. The metre values and rear are C regressions.
test("027 each transverse eave interval blocks flight at both ends of the long court", () => {
  expect(hall.length).toBeCloseTo(gym.w, 5);
  expect(hall.width).toBe(gym.d);
  expect(hall.stations).toHaveLength(8);
  const nav = navs[0]!;
  for (const x of [-hall.span, 0, hall.span]) {
    for (const [v, h] of hall.profile) {
      const q = at(x, v!);
      expect(nav.cameraClear(q.x, h!, q.z)).toBe(false);
      expect(nav.canFly(q.x, q.z, h! - 0.2)).toBe(false);
      expect(nav.canFly(q.x, q.z, h! + 1.41)).toBe(true);
    }
  }
  expect(hall.profile.at(-1)![1]! - hall.profile[0]![1]!).toBeGreaterThan(4);
});

test("027 inclined supports block at foot and head, with an open central bay", () => {
  for (const nav of navs)
    for (const s of [-1, 1]) {
      for (const x of hall.stations) {
        const p = at(x, s * hall.shoe);
        expect(nav.support(p.x, p.z, 0)).toBeNull();
        const top = hall.tops[s < 0 ? 0 : 1]!;
        for (let i = 0; i <= 25; i++) {
          const q = at(x, s * (hall.shoe + ((hall.crown - hall.shoe) * i) / 25));
          expect(nav.cameraClear(q.x, 0.37 + ((top - 0.37) * i) / 25, q.z)).toBe(false);
        }
      }
      for (const direction of [-1, 1]) {
        const j = new Journey(nav);
        const p = at(0, s * 30.8);
        expect(j.moveTo(p, -gym.yaw + (s < 0 ? Math.PI : 0))).toBe(true);
        j.look(direction * 0.003, 0);
        for (let i = 0; i < 130; i++) j.tick({ ...neutral(), forward: 1 });
        const edge = toLocal(gym, j.eye);
        expect(Math.abs(edge.x)).toBeLessThan(0.13);
        expect(s * edge.z).toBeGreaterThan(gym.d * 0.5 + 0.54);
        expect(s * edge.z).toBeLessThan(gym.d * 0.5 + 0.79);
        for (let i = 0; i < 120 && distance(j.eye, p) > 0.18; i++)
          j.tick({ ...neutral(), forward: -1 });
        expect(distance(j.eye, p)).toBeLessThan(0.21);
      }
    }
});

test("027 restore a former paved position displaced by a new pillar or by the entrance return", async () => {
  const v2 = {
    v: 1,
    groundRevision: 2,
    mode: "walk",
    y: 0,
    yaw: 0.64,
    pitch: 0.32,
    sound: true,
    dusk: true,
    trail: 1,
    stamps: ["gate"],
    best: 64.2,
  };
  for (const nav of navs) {
    const j = new Journey(nav),
      check = new Journey(nav);
    for (const p of [
      at(-gym.w / 2 - 1.63, -17.4),
      at(-gym.w / 2 - 3.84, -11.5),
      at(hall.stations[2]!, hall.shoe),
      at(hall.stations[4]!, -hall.shoe),
    ]) {
      const old = { ...v2, ...p };
      expect(nav.support(p.x, p.z, 0)).toBeNull();
      expect(await j.restorePosition(JSON.stringify({ ...old, groundRevision: 3 }))).toBe(false);
      expect(await j.restorePosition(JSON.stringify({ ...old, y: 3.5 }))).toBe(false);
      expect(await j.restorePosition(JSON.stringify(old))).toBe(true);
      expect(distance(j.eye, p)).toBeLessThanOrEqual(5.26);
      expect(check.restore(j.serialize())).toBe(true);
      expect(check.feet).toBe(0);
      expect(check.trail).toBe(1);
      expect(check.best).toBe(64.2);
    }
    expect(await j.restorePosition(JSON.stringify({ ...v2, ...at(0, 0) }))).toBe(false);
  }
});
