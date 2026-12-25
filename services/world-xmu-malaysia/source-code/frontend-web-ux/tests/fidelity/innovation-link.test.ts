import { expect, test } from "bun:test";
import { interiors } from "../../src/indoor/catalogue";
import { accessible, restorePose, spawn } from "../../src/indoor/motion";
import type { Layout } from "../../src/indoor/layout";
const load = (id: string) => interiors.find((p) => p.id === id)!.load(id);
function pass(r: Layout, x: number, z: number, u: number, v: number) {
  const n = Math.ceil(Math.hypot(x - u, z - v) / 0.045);
  for (let j = 0; j <= n; j++)
    expect(accessible(r, x + ((u - x) * j) / n, z + ((v - z) * j) / n), r.id + " " + j).toBe(0);
  const saved = { ...spawn(r), x: u, z: v };
  expect(restorePose(r, JSON.stringify({ ...saved, id: r.id }))).toEqual(saved);
}
test("VT010 and VT013: the centre aisle runs past the glass circle and into the row of terminals", async () => {
  const r = await load("061");
  pass(r, 0, 6.966, 0.2345, -12.665);
  pass(r, 0.2345, -12.665, 0.2345, -18.83);
  expect(accessible(r, 0, -19.762)).toBeNull();
  const desks = r.pieces.filter(
    (p) =>
      p.z < -19 &&
      p.z > -20.7 &&
      Math.abs(p.x) < 6 &&
      p.finish === "birch" &&
      p.w > 2 &&
      p.y > 0.67,
  );
  expect(desks).toHaveLength(3);
  expect(r.pieces.some((p) => p.finish === "slat" && p.z < -18 && p.y > 3)).toBe(true);
});
test("VT019 and VT013 agree on a closed patterned glass wall. Saves use the active entrance's local coordinates", async () => {
  const photos = [];
  for (const id of ["061", "064", "065", "070"]) {
    const r = await load(id);
    photos.push(...r.stations.map((s) => s.photo));
    expect(r.pieces.filter((p) => p.text === "ROBOTIC\nLAB")).toHaveLength(1);
    expect(r.pieces.filter((p) => p.text === "IT OFFICE")).toHaveLength(1);
    const p = spawn(r);
    expect(accessible(r, p.x, p.z)).toBe(p.floor);
    if (id === "064") {
      pass(r, 4.638, 2.151, 4.638, 4.779);
      pass(r, 4.638, 4.779, 5.041, 4.779);
      pass(r, 5.041, 4.779, 5.041, 6.87);
      for (let x = -1.77; x < 9.5; x += 0.085) expect(accessible(r, x, 7.25)).toBeNull();
      expect(
        r.pieces.filter((p) => p.finish === "frost" && p.z > 7.15 && p.z < 7.34 && p.y < 2).length,
      ).toBeGreaterThan(30);
    }
    if (id === "070") {
      pass(r, -1.024, 0.227, -1.024, -4.079);
      expect(accessible(r, -1.024, -4.49)).toBeNull();
    }
  }
  expect(photos).toEqual(["VT008", "VT009", "VT010", "VT013", "VT014", "VT019"]);
});
test("VT013 faces the room lettering left to right and has an unobstructed view of the blue floor sign", async () => {
  const r = await load("064"),
    a = spawn(r);
  const maker = r.pieces.find((p) => p.text === "MAKERSPACE" && p.y > 2.8)!;
  const lab = r.pieces.find((p) => p.text === "ROBOTIC\nLAB")!;
  const innovation = r.pieces.find((p) => p.text === "INNOVATION SPACE")!;
  expect(maker.finish).toBe("chalk");
  // For a visitor looking along +Z the right of the image is -X.
  expect(innovation.x).toBeGreaterThan(lab.x);
  const b = r.pieces.find((p) => p.finish === "cobalt" && p.z < -6.5 && p.x < -6.2 && p.w > 0.6)!;
  for (const p of r.pieces.filter((p) => p.h > 2 && p.form === "drum")) {
    const t =
      ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) /
      ((b.x - a.x) ** 2 + (b.z - a.z) ** 2);
    if (t > 0 && t < 1)
      expect(Math.hypot(p.x - a.x - t * (b.x - a.x), p.z - a.z - t * (b.z - a.z))).toBeGreaterThan(
        p.w / 2 + 0.1,
      );
  }
});
test("VT013: the lab sign is centred above the doors, between the innovation sign and the second column", async () => {
  const r = await load("064");
  const a = spawn(r);
  // Use the same azimuth offset as the original makerspace station.
  const az = (x: number, z: number) =>
    15.17 + ((a.yaw + Math.atan2(x - a.x, a.z - z)) * 180) / Math.PI;
  const lab = r.pieces.find((p) => p.text === "ROBOTIC\nLAB")!;
  const left = r.pieces.find((p) => p.text === "INNOVATION SPACE")!;
  expect(az(lab.x, lab.z)).toBeCloseTo(169, 0);
  expect(az(left.x, left.z)).toBeGreaterThan(154);
  expect(az(left.x, left.z)).toBeLessThan(162);
  const pillar = r.pieces.find(
    (p) => p.form === "drum" && p.finish === "chalk" && p.z > 5 && p.z < 7 && p.h > 3,
  )!;
  expect(pillar).toBeDefined();
  const firstEdge =
    az(pillar.x, pillar.z) -
    (Math.asin(pillar.w / (2 * Math.hypot(pillar.x - a.x, pillar.z - a.z))) * 180) / Math.PI;
  expect(firstEdge).toBeGreaterThan(az(lab.x - lab.w / 2, lab.z));
  expect(accessible(r, pillar.x, pillar.z)).toBeNull();
  expect(
    r.pieces.some(
      (p) =>
        p.form === "drum" &&
        p.finish === "graphite" &&
        p.x === pillar.x &&
        p.z === pillar.z &&
        p.w > 1.5,
    ),
  ).toBe(true);
});
