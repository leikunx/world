import { expect, test } from "bun:test";
import section from "../../../../data/survey/lab-annex.json";
import { Journey, neutral } from "../../src/journey";
import { Land, decode, Surface } from "../../src/land";
import { Navigation, roofLevel } from "../../src/navigation";
import { plantings } from "../../src/plantings";
import { distance, local, wings } from "../../src/survey";

const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const worlds = [517, 941, 1321, 9299911].map((seed) => new Navigation(land, plantings(land, seed)));
const pair = wings.filter((w) => w.id.startsWith("biochem-lab-"));

// C: the dimensions come from the two registered eave axes. VR3 shows
// the type of the roofs, not their pitch or a public landing on top.
test("both long roofs keep the 095 Blender profile and reject landings", () => {
  expect(pair.length).toBe(2);
  expect(Math.hypot(section.rise, section.half)).toBeCloseTo(section.slope, 3);
  expect(Math.atan2(section.rise, section.half)).toBeCloseTo(section.pitch, 3);
  const nav = worlds[0]!;
  for (const w of pair)
    for (const u of [-w.w / 2, 0, w.w / 2]) {
      let last = Infinity;
      for (let k = 0; k <= 20; k++) {
        const r = (section.half * k) / 20;
        const p = local(w, u, r),
          q = local(w, u, -r);
        const h = roofLevel(w, p.x, p.z);
        expect(h).toBeCloseTo(roofLevel(w, q.x, q.z), 5);
        expect(h).toBeLessThan(last);
        expect(nav.cameraClear(p.x, h + 0.12, p.z)).toBe(false);
        expect(nav.cameraClear(p.x, h + 0.26, p.z)).toBe(true);
        if (r < w.d / 2) expect(nav.support(p.x, p.z, 70, true)).toBeNull();
        last = h;
      }
    }
});

test("both service branches at Ziqiang remain continuous on foot, including their junction", () => {
  const branches = [
    [
      [87, -526],
      [104, -515],
      [119, -522],
      [135, -532],
      [153, -544],
      [161, -550],
    ],
    [
      [104, -515],
      [117, -508],
      [125, -513],
      [147, -530],
      [151, -534],
      [148, -541],
    ],
    [
      [103, -515],
      [114, -518],
      [130, -528],
      [155, -545],
      [160, -549],
    ],
  ] as const;
  for (const nav of worlds)
    for (const branch of branches) {
      const path = branch.map(([x, z]) => ({ x, z }));
      const j = new Journey(nav);
      expect(j.moveTo(path[0]!)).toBe(true);
      for (const order of [path, path.slice().reverse()])
        for (const p of order.slice(1)) {
          let ticks = 0;
          while (distance(j.eye, p) > 0.17 && ++ticks < 480) {
            j.look(Math.atan2(p.x - j.eye.x, j.eye.z - p.z) - j.eye.yaw, 0);
            j.tick({ ...neutral(), forward: 1 });
            expect(j.feet).toBe(0);
            expect([Surface.Asphalt, Surface.Plaza]).toContain(land.at(j.eye.x, j.eye.z));
          }
          expect(distance(j.eye, p)).toBeLessThanOrEqual(0.17);
        }
    }
});

test("a changed trunk recovers only legacy positions at their actual ground height", async () => {
  // Recorded v2 pose on the avenue. Place the enlarged trunk independently
  // of the current tree seed so future canopy edits keep this case active.
  const old = {
    v: 1,
    groundRevision: 2,
    x: 87,
    y: 0,
    z: -515.75,
    yaw: 0.64,
    pitch: 0.32,
    mode: "walk",
    dusk: true,
    sound: true,
    best: 64.2,
    stamps: ["gate"],
    trail: 1,
  };
  const tree = {
    ...plantings(land, 517)[0]!,
    species: "bay" as const,
    x: 87.38702160722441,
    y: 0,
    z: -515.1907797617624,
    height: 9.989347280958528,
  };
  expect(
    new Navigation(land, [{ ...tree, height: 8.998267753171362 }]).support(old.x, old.z, old.y),
  ).toBe(0);
  const nav = new Navigation(land, [tree]),
    j = new Journey(nav);
  expect(j.restore(JSON.stringify(old))).toBe(false);
  for (const bad of [{ groundRevision: 3 }, { y: 3 }, { mode: "fly" }, { best: null }]) {
    expect(await j.restorePosition(JSON.stringify({ ...old, ...bad }))).toBe(false);
  }
  expect(await j.restorePosition(JSON.stringify(old))).toBe(true);
  expect(distance(j.eye, old)).toBeLessThanOrEqual(0.751);
  expect(JSON.parse(j.serialize())).toMatchObject({
    groundRevision: 3,
    best: 64.2,
    dusk: true,
    sound: true,
    trail: 1,
    stamps: ["gate"],
  });
  expect(new Journey(nav).restore(j.serialize())).toBe(true);
});
