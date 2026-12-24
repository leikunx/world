import { expect, test } from "bun:test";
import * as T from "three";
import { classPupils } from "../src/class-pupils";
import { deskPlan, pupilSeats, type PupilSeat } from "../src/desk-plan";
import type { Library } from "../src/kit";
import { schools } from "../src/school-plan";

// The Sculta loader normalizes every shape to fit a centred unit box.
// Using that whole box as a proxy also includes the extremities of a pose.
const shapes = ["curl", "column", "block"];
const lib = {
  geometry: new Map(shapes.map((name) => [name, new T.BoxGeometry()])),
  materials: { plain: new T.MeshLambertMaterial() },
} as unknown as Library;

test("each class reserves distinct desks for all four activities, keeping the back row open", () => {
  for (const wing of schools)
    for (const room of wing.rooms) {
      const plan = deskPlan(room);
      const desks = plan.banks.flatMap((b) => b.zs);
      const seats = pupilSeats(room, false);
      expect(seats).toHaveLength(6);
      expect(new Set(seats.map((s) => s.x + "/" + s.z)).size).toBe(seats.length);
      const compact = pupilSeats(room, true);
      expect(compact).toEqual(seats.slice(0, 4));
      expect(new Set(compact.map((s) => s.task)).size).toBe(4);
      expect(new Set(seats.map((s) => s.phase)).size).toBe(seats.length);
      for (const s of seats) {
        expect(plan.xs.slice(0, -1)).toContain(s.x);
        expect(desks).toContain(s.z);
        expect(s.y).toBe(room.y);
        expect(Math.abs(s.z - plan.center)).toBeGreaterThan(0.9);
      }
    }
});

function dimensions(root: T.Group) {
  const m = new T.Matrix4();
  const frame = new T.Box3();
  const piece = new T.Box3();
  const span = new T.Box3(new T.Vector3(-0.5, -0.5, -0.5), new T.Vector3(0.5, 0.5, 0.5));
  const size = new T.Vector3();
  let forearm = 0;
  for (const mesh of root.children as T.InstancedMesh[]) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      frame.union(piece.copy(span).applyMatrix4(m));
      size.setFromMatrixScale(m);
      // First white sleeve belongs to the writing or raised hand.
      if (!forearm && mesh.name.endsWith("column") && Math.abs(size.x - 0.083) < 0.00001)
        forearm = size.y;
    }
  }
  return { frame, forearm };
}

test("full motion stays within a single desk pair, shoes on the floor and arms below the board sight line", () => {
  const origin = { x: 0, y: 0, z: 0, phase: 0 };
  for (const task of ["read", "write", "raise", "listen"] as const)
    for (const low of [false, true])
      for (const style of [0, 1, 2]) {
        const seat: PupilSeat = { ...origin, task, style };
        const figures = classPupils(lib, [seat], low);
        const bounds = new T.Box3();
        let highest = 0,
          lowest = 2;
        const sleeve = dimensions(figures.root).forearm;
        for (let step = 0; step < 160; step++) {
          figures.pose(step / 12);
          const { frame, forearm } = dimensions(figures.root);
          bounds.union(frame);
          highest = Math.max(highest, frame.max.y);
          lowest = Math.min(lowest, frame.max.y);
          if (task === "raise") expect(forearm).toBeCloseTo(sleeve, 6);
        }
        expect(bounds.min.x).toBeGreaterThan(-0.2);
        expect(bounds.max.x).toBeLessThan(0.6);
        expect(bounds.min.z).toBeGreaterThan(-0.3);
        expect(bounds.max.z).toBeLessThan(0.3);
        expect(bounds.min.y).toBeCloseTo(0, 6);
        expect(highest).toBeLessThan(1.54);
        if (task === "raise") expect(highest - lowest).toBeGreaterThan(0.075);
      }
});

test("a full classroom reuses its three buffers, colors and shared materials across poses", () => {
  for (const low of [false, true]) {
    const seats = pupilSeats(schools[0]!.rooms[0]!, low);
    const { root, pose } = classPupils(lib, seats, low);
    expect(root.children).toHaveLength(3);
    const batches = root.children as T.InstancedMesh[];
    expect(batches.reduce((total, b) => total + b.count, 0)).toBeLessThan(low ? 260 : 520);
    for (const mesh of batches) {
      expect(mesh.material).toBe(lib.materials.plain);
      expect(mesh.castShadow).toBeFalse();
      const buffer = mesh.instanceMatrix;
      const matrices = buffer.array.slice();
      const colors = mesh.instanceColor!.array.slice();
      pose(2.3);
      expect(mesh.instanceMatrix).toBe(buffer);
      expect(mesh.instanceMatrix.array).not.toEqual(matrices);
      expect(mesh.instanceColor!.array).toEqual(colors);
      pose(0);
      expect(mesh.instanceMatrix.array).toEqual(matrices);
    }
  }
});
