import { expect, test } from "bun:test";
import { studentCommons } from "../../src/indoor/student-commons";
import { accessible, advance, restorePose, spawn, type Location } from "../../src/indoor/motion";
import { trips } from "./room-plans";
import { join } from "node:path";

const lounge = studentCommons("216");
const clinic = studentCommons("219");
test("B1-G03 and B1-G11 each have a walkable photo position independent of the floor guide", async () => {
  const base = join(import.meta.dir, "../../../../test/dataset");
  const records = await Bun.file(join(base, "补证沿革-02.json")).json();
  for (const room of [lounge, clinic]) {
    const entry = records.补证[room.id];
    expect(entry.门前或室内实走).toBe(true);
    expect(Object.keys(entry.取景)).toHaveLength(room === clinic ? 1 : 2);
    for (const view of Object.values(entry.取景) as {
      定点实拍: { 站位: Location };
    }[]) {
      const point = view.定点实拍.站位;
      expect(restorePose(room, JSON.stringify({ ...point, id: room.id }))).toEqual(point);
    }
    expect(trips[room.id]!.slice(0, 3).map((row) => row[0])).toEqual(
      entry.待补转实证["动作-1"].实走.碰撞,
    );
  }
  expect(() => studentCommons("204")).toThrow();
});

test("the glass, sofa, rug pattern and bookcases are separate surfaces in the English Lounge", () => {
  expect(lounge.pieces.filter((p) => p.finish === "glass" && p.z > 4)).toHaveLength(1);
  expect(
    lounge.pieces.filter((p) => p.w < 0.07 && p.h > 0.18 && p.z < -3.9 && p.finish.startsWith("#"))
      .length,
  ).toBeGreaterThan(100);
  for (const finish of ["scarlet", "ochre", "plum"]) {
    expect(lounge.pieces.some((p) => p.y < 0.01 && p.w === p.d && p.finish === finish)).toBe(true);
  }
  expect(lounge.pieces.some((p) => p.finish === "greenCurtain" && p.h > 2.6)).toBe(true);
  expect(accessible(lounge, 0.62, 3.915)).toBeNull();
  expect(accessible(lounge, 0.237, 2.833)).toBeNull();
  expect(accessible(lounge, -2.1, -5.84)).toBeNull();
  expect(accessible(lounge, -0.972, 4.021)).toBe(0);
  // The folding glass is not evidence of a connection to the rest of B1.
  expect(accessible(lounge, -0.972, 4.498)).toBeNull();
});

test("the clinic has a recessed dark double door, the right brick return and a freestanding display", () => {
  const title = clinic.pieces.find((p) => p.text === "PluxHealth Clinic");
  expect(title?.y).toBeGreaterThan(2.35);
  expect(clinic.pieces.filter((p) => p.finish === "glass" && p.h > 2.1)).toHaveLength(2);
  expect(clinic.pieces.some((p) => p.finish === "clayBrick" && p.x > 1.4)).toBe(true);
  expect(clinic.pieces.some((p) => p.finish === "cabinetBlue" && p.z > -0.3 && p.h > 1.5)).toBe(
    true,
  );
  expect(accessible(clinic, 0.9, -0.16)).toBeNull();
  for (let i = 0; i <= 25; i++) {
    expect(accessible(clinic, -0.347, 1.44 - i * 0.09)).toBe(0);
  }
  for (const x of [-0.51, 0, 0.33]) {
    const pose = { ...spawn(clinic), x, z: -0.81, yaw: 0 };
    for (let frame = 0; frame < 30; frame++) advance(clinic, pose, 1, 0, 0.096);
    expect(pose.z).toBeGreaterThan(-1);
    expect(pose.z).toBeLessThan(-0.91);
    expect(accessible(clinic, x, -1.42)).toBeNull();
  }
});

test("the right brick and whiteboard remain in their original photographed fields", () => {
  const horizontal = (room: typeof clinic, x: number, z: number, fov: number) => {
    const p = spawn(room);
    const angle = Math.atan2(x - p.x, p.z - z) + p.yaw;
    return 0.5 + Math.tan(angle) / (2 * Math.tan((fov * Math.PI) / 360));
  };
  const brick = clinic.pieces.find((p) => p.finish === "clayBrick")!;
  const left = horizontal(clinic, brick.x - brick.w / 2, brick.z + brick.d / 2, 42);
  // SFS 82C. The outer right edge is brick above the blue display.
  expect(left).toBeGreaterThan(0.65);
  expect(left).toBeLessThan(0.91);
  const board = lounge.pieces.find((p) => p.finish === "ivory" && p.d > 2)!;
  expect(horizontal(lounge, board.x, board.z + board.d / 2, 69)).toBeGreaterThan(0);
  const shelfReturn = lounge.pieces.filter((p) => p.finish === "bronzeOak" && p.yaw > 1.5);
  expect(shelfReturn.some((p) => p.w > 0.9)).toBe(true);
});
