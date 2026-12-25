import { expect, test } from "bun:test";
import { Land, decode } from "../../src/land";
import { Journey } from "../../src/journey";
import { Navigation, playerRadius } from "../../src/navigation";
import { plantings } from "../../src/plantings";
import { basketFoot, courtFinish, courts } from "../../src/sports-sites";
import { distance, local } from "../../src/survey";
import { practice, rangeBlocks } from "../../src/hills";
const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const nav = new Navigation(land, plantings(land, 517));
const group = courts.filter((c) => c.kind === "basket");
// C regression only. EW49-06 and EW75-24 locate the two banks,
// but the new court count around the north field is still unresolved.
test("the two banks in the centre no longer share the same finish", () => {
  const middle = group.filter((c) => c.x > 0 && c.x < 610);
  expect(middle.filter((c) => courtFinish(c) === "cement")).toHaveLength(16);
  expect(middle.filter((c) => courtFinish(c) === "basket")).toHaveLength(8);
  const south = group.filter((c) => c.x < 0);
  expect(south.map(courtFinish)).toEqual(["south", "south", "trackside"]);
});
test("both outside edges of every basketball frame stop the player's body, including the last two centimetres", async () => {
  const j = new Journey(nav),
    check = new Journey(nav);
  for (const c of group)
    for (const face of [-1, 1]) {
      const base = face * basketFoot.x;
      for (const side of [-1, 1]) {
        const edge = side * (basketFoot.depth / 2 + playerRadius - 0.009);
        const p = local(c, base, edge);
        expect(nav.support(p.x, p.z)).toBeNull();
        const old = {
          v: 1,
          groundRevision: 2,
          x: p.x,
          y: 0,
          z: p.z,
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
        expect(await j.restorePosition(JSON.stringify({ ...old, y: 2 }))).toBe(false);
        expect(await j.restorePosition(JSON.stringify(old))).toBe(true);
        expect(j.feet).toBe(0);
        expect(distance(j.eye, p)).toBeLessThanOrEqual(1.51);
        expect(check.restore(j.serialize())).toBe(true);
        expect(check.best).toBe(64.2);
        expect(check.stamps.has("gate")).toBe(true);
      }
      const under = local(c, face * 13.19, 0);
      expect(nav.support(under.x, under.z)).toBe(0);
      expect(nav.cameraClear(under.x, 3.16, under.z)).toBe(false);
    }
});
test("field-facing blue fascia follows the 24 radial bays, separate from the back edge", () => {
  expect(rangeBlocks.bluecap0).toHaveLength(24);
  for (const [x, y, z, w, h, d, yaw] of rangeBlocks.bluecap0) {
    const p = local(practice, x!, z!);
    expect(y).toBeCloseTo(5.56, 3);
    expect(Math.hypot(x!, 109 - z!)).toBeCloseTo(109 - 6.39, 3);
    expect(nav.cameraClear(p.x, y!, p.z)).toBe(false);
    expect(nav.cameraClear(p.x, y! + h! * 0.5 + 0.31, p.z)).toBe(true);
    expect(d).toBeLessThan(w!);
    expect(Math.abs(yaw!)).toBeLessThan(0.4);
  }
});
