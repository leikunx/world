import { expect, test } from "bun:test";
import { interiors } from "../../src/indoor/catalogue";
import { accessible, spawn } from "../../src/indoor/motion";
import { readFileSync } from "node:fs";
const tour = JSON.parse(
  readFileSync(new URL("../../../../test/dataset/补证沿革-02.json", import.meta.url), "utf8"),
).补证;
const open = async (id: string) => interiors.find((a) => a.id === id)!.load(id);
test("each video still has a valid position separate from original panorama and walk starts", async () => {
  for (const id of ["104", "105", "108", "110", "121", "124", "157", "158", "206"]) {
    const room = await open(id);
    const ref = Object.values(tour[id].取景)[0] as {
      定点实拍: { 站位: { x: number; z: number; floor: number } };
    };
    const p = ref.定点实拍.站位;
    expect(accessible(room, p.x, p.z, p.floor)).toBe(p.floor);
    for (const k of [...room.stations, spawn(room)])
      expect(Math.hypot(p.x - k.x, p.z - k.z)).toBeGreaterThan(0.5);
  }
});
test("the fixed lecture hall has separate metal seat slats and armrests", async () => {
  const hall = await open("105");
  const bands = hall.pieces.filter(
    (p) =>
      p.finish === "silver" && p.w < 0.55 && p.w > 0.42 && p.h < 0.06 && p.y < 0.88 && p.y > 0.54,
  );
  expect(bands.length).toBeGreaterThanOrEqual(72 * 4);
  expect(
    hall.pieces.filter(
      (p) =>
        p.finish === "steel" && p.d > 0.31 && p.d < 0.48 && p.y > 0.6 && p.y < 0.75 && p.w < 0.07,
    ).length,
  ).toBeGreaterThanOrEqual(72);
});
test("six desks form each tutorial island and leave the glass-door aisle clear", async () => {
  const tutorial = await open("108");
  expect(tutorial.stops.filter((b) => b.round && b.w > 1.53 && b.w < 1.87).length).toBe(4);
  for (let i = 0; i <= 32; i++) expect(accessible(tutorial, -4.406, 0.572 + i * 0.1)).toBe(0);
});
test("the rear desk, room partitions and window-side table cannot be crossed", async () => {
  const lab = await open("124");
  expect(accessible(lab, 1.92, 1.42)).toBeNull();
  expect(accessible(lab, 1.61, 4.27)).toBeNull();
  const room = await open("110");
  expect(accessible(room, 1.17, 1.57)).toBeNull();
  expect(accessible(room, -2.743, 2.57)).toBe(0);
});
test("the two dorm windows occupy different walls and meet the basin mirrors", async () => {
  const d = await open("157"),
    ly = await open("158");
  const pane = d.pieces.find((p) => p.finish === "glass" && p.x < -1.7 && p.z < -2.4 && p.w > 1.2);
  expect(pane).toBeDefined();
  expect(pane!.yaw).toBeCloseTo(Math.PI / 2, 5);
  expect(ly.pieces.find((p) => p.finish === "glass" && p.z < -4.2)!.yaw).toBe(0);
  expect(d.pieces.find((p) => p.finish === "mirrorWall")!.w).toBeGreaterThan(1.82);
});
test("the pantry has one tap above a distinct basin rim", async () => {
  const room = await open("206");
  const sink = room.pieces.filter(
    (p) => Math.abs(p.x - 3.463) < 0.363 && Math.abs(p.z + 2.777) < 0.311,
  );
  const taps = sink.filter(
    (p) => p.finish === "chrome" && p.form === "drum" && p.y > 0.95 && p.h > 0.26,
  );
  expect(taps).toHaveLength(1);
  expect(sink.some((p) => p.finish === "silver" && p.w > 0.62 && p.z > -2.6 && p.y > 0.89)).toBe(
    true,
  );
});
test("the folded writing panels leave the fixed seat armrests exposed", async () => {
  const hall = await open("105");
  expect(
    hall.pieces.filter((p) => p.finish === "walnut" && p.h > 0.31 && p.y < 0.58 && p.w > 0.49),
  ).toHaveLength(72);
});
