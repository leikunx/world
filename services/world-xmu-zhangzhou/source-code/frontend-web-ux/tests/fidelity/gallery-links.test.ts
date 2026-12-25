import { test, expect } from "bun:test";
import { Land, decode } from "../../src/land";
import { Navigation } from "../../src/navigation";
import { Journey, neutral } from "../../src/journey";
import { plantings } from "../../src/plantings";
import { galleryLevel, colonnades, arcadeBays, archProfile } from "../../src/gallery-links";
import { profileGeometry } from "../../src/profile-geometry";

const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const navs = [517, 941, 1321, 9299911].map((seed) => new Navigation(land, plantings(land, seed)));

test("both ends of four second-floor galleries can change levels, cross on foot, save and return without changing floors by walking", () => {
  for (const nav of navs) {
    for (const [a, end, z] of colonnades)
      for (const direction of [1, -1]) {
        const start = direction === 1 ? a + 2 : end - 2;
        const j = new Journey(nav);
        expect(j.moveTo({ x: start, z }, (direction * Math.PI) / 2)).toBe(true);
        expect(j.feet).toBe(0);
        expect(j.changeGallery()).toBe(true);
        expect(j.altitude).toBe(0);
        expect(j.feet).toBe(galleryLevel);
        j.ride();
        expect(j.mode).toBe("walk");
        let halfway = false;
        for (let k = 0; k < 560; k++) {
          j.tick({ ...neutral(), forward: 1 });
          expect(j.feet).toBe(galleryLevel);
          expect(Math.abs(j.eye.z - z)).toBeLessThan(0.01);
          if (Math.abs(j.eye.x - (a + end) / 2) < 1) {
            if (!halfway) {
              halfway = true;
              expect(j.changeGallery()).toBe(false);
              const copy = new Journey(nav);
              expect(copy.restore(j.serialize())).toBe(true);
              expect(copy.feet).toBe(galleryLevel);
              for (let l = 0; l < 90; l++) copy.tick({ ...neutral(), right: 1 });
              expect(Math.abs(copy.eye.z - z)).toBeGreaterThan(0.94);
              expect(Math.abs(copy.eye.z - z)).toBeLessThan(1.26);
              expect(copy.feet).toBe(galleryLevel);
            }
          }
        }
        expect(halfway).toBe(true);
        expect(Math.abs(j.eye.x - (direction === 1 ? end : a))).toBeLessThan(1.21);
        expect(j.changeGallery()).toBe(true);
        expect(j.feet).toBe(0);
        const r = new Journey(nav);
        expect(r.restore(j.serialize())).toBe(true);
        expect(r.feet).toBe(0);
      }
  }
});

test("stone piers, transverse clearances, tiled roof and floor slab match the two storeys", () => {
  expect(colonnades).toHaveLength(4);
  const g = profileGeometry(archProfile);
  const pos = g.getAttribute("position"),
    index = g.getIndex()!;
  // The flat facing of each spandrel is a fan inside the Blender
  // outline. A fold would leave an invisible triangular hole.
  for (let i = 0; i < archProfile.length * 6; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    const area =
      (pos.getX(b) - pos.getX(a)) * (pos.getY(c) - pos.getY(a)) -
      (pos.getY(b) - pos.getY(a)) * (pos.getX(c) - pos.getX(a));
    expect(area * pos.getZ(a)).toBeGreaterThan(0);
  }
  for (const nav of navs)
    for (const [a, end, z] of colonnades) {
      const x = (a + end) / 2;
      expect(nav.support(x, z, 0)).toBe(0);
      expect(nav.support(x, z, galleryLevel)).toBe(galleryLevel);
      expect(nav.support(x, z, 15, true)).toBeNull();
      expect(nav.support(x, z, 2)).toBeNull();
      expect(nav.canFly(x, z, 2)).toBe(false);
      expect(nav.canFly(x, z, 7.2)).toBe(false);
      expect(nav.canFly(x, z, 10)).toBe(true);
      expect(nav.cameraClear(x, 4, z)).toBe(false);
      expect(nav.cameraClear(x, 5.7, z)).toBe(true);
      for (const { x: center, pitch } of arcadeBays(a)) {
        for (const s of [-1, 1]) {
          const t = z + s * 1.86;
          expect(nav.support(center, t, 0)).toBeNull();
          if (pitch) {
            expect(nav.support(center + pitch * 0.5, t, 0)).toBe(0);
            expect(nav.support(center + pitch * 0.5, t, galleryLevel)).toBeNull();
          }
        }
      }
    }
});
