import { expect, test } from "bun:test";
import { interiors } from "../../src/indoor/catalogue";
import { accessible } from "../../src/indoor/motion";

const load = (id: string) => interiors.find((p) => p.id === id)!.load(id);

test("VT008, VT009, VT011, VT012, VT015 and VT018 face the same uninterrupted ground floor", async () => {
  const [floor, ...wings] = await Promise.all(["061", "062", "063", "066", "069"].map(load));
  const photos = [floor!, ...wings].flatMap((r) => r.stations.map((s) => s.photo));
  expect(photos.sort()).toEqual(["VT008", "VT009", "VT010", "VT011", "VT012", "VT015", "VT018"]);
  const labels = floor!.pieces.filter((p) => p.text === "IT OFFICE");
  expect(labels).toHaveLength(1);
  expect(labels[0]!.x).toBeCloseTo(-14.54, 1);
  for (const room of wings) {
    expect(room.pieces.length).toBe(floor!.pieces.length);
    expect(room.stops.length).toBe(floor!.stops.length);
    expect(room.levels.length).toBe(floor!.levels.length);
  }
  const main = floor!;
  for (let x = -10.65; x < 12.85; x += 0.04) expect(accessible(main, x, 7.188)).toBe(0);
  for (let z = 7.188; z <= 16.15; z += 0.04) expect(accessible(main, -8.863, z)).toBe(0);
  for (let x = -10.69; x >= -22.7; x -= 0.04) expect(accessible(main, x, 19.79)).toBe(0);
  expect(accessible(main, -14.58, 17.86)).toBeNull();
  expect(accessible(main, -14.58, 21.08)).toBeNull();
});

test("the exhibition is visible on both approaches and travels with each entrance", async () => {
  for (const id of ["061", "062", "063", "066", "069"]) {
    const r = await load(id);
    expect(r.galleryShader?.()).toContain("f==14");
    const stands = r.pieces.filter((p) => p.finish.startsWith("print") && p.w === 1.382);
    expect(stands.length).toBeGreaterThan(16);
    expect(new Set(stands.map((p) => p.finish)).size).toBe(5);
    if (id === "061") {
      const atPost = stands.filter((p) => p.z > 2.7 && p.z < 3.81 && Math.abs(p.x) > 5);
      for (const side of [-1, 1])
        for (const facing of [-1, 1])
          expect(
            atPost.filter((p) => p.x * side > 0 && Math.cos(p.yaw) * facing > 0.9),
          ).toHaveLength(2);
    }
  }
});
