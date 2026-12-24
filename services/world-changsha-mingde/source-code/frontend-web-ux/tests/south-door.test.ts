import { expect, test } from "bun:test";
import { BoxGeometry, CylinderGeometry, InstancedMesh, Matrix4, MeshBasicMaterial } from "three";
import type { Library } from "../src/kit";
import { grille } from "../src/south-door-model";
import { setStreets, streetMap } from "../src/district/extent";
import { streetMap as district } from "../src/district/plan";
import { offset, southGate } from "../src/fixtures";
import { allowed, initial, landOrFly, move, readSave } from "../src/navigation";
import {
  SouthDoor,
  bySouth,
  foldedGap,
  gateSensor,
  lattice,
  link,
  motorWidth,
  ribs,
  southAcross,
  southDoor,
  southSide,
  span,
} from "../src/south-door";

const player = (u: number, v: number, altitude = 0) => {
  const [x, z] = offset(southGate, u, v);
  return { x, z, altitude };
};
const away = player(0, -4);
function settle(door: SouthDoor, dt = 0.05) {
  for (let i = 0; i < Math.ceil(4 / dt); i++) door.advance(dt, away);
  expect(door.active).toBe(false);
  expect(door.advance(dt, away)).toBe(false);
}

test("both steel lattices fold without shifting the anchors or stretching a link", () => {
  for (const open of [0, 0.15, 0.33, 0.5, 0.72, 1]) {
    const { first, gap, angle, pitch } = lattice(open);
    expect(first).toBeCloseTo(motorWidth + gap, 8);
    expect(first + pitch * ribs).toBeCloseTo(span, 8);
    expect(Math.sin(angle) * link).toBeCloseTo(pitch, 8);
    expect(gap).toBeCloseTo(open * foldedGap, 8);
    expect(pitch).toBeGreaterThan(0.067);
  }
});

test("the wall controls and sensor use the rotated gate frame on both sides", () => {
  for (const side of [-1, 1]) {
    const [x, z] = offset(southGate, 5.37 * side, 1.09 * side);
    expect(southAcross(x, z)).toBeCloseTo(5.37 * side, 8);
    expect(southSide(x, z)).toBeCloseTo(1.09 * side, 8);
    expect(bySouth(x, z)).toBeTrue();
    expect(bySouth(...offset(southGate, 0, 12 * side))).toBeFalse();
    expect(gateSensor(player(2, 1 * side))).toBeTrue();
    expect(gateSensor(player(2, 1.1 * side))).toBeFalse();
    expect(gateSensor(player(0, 0, 2.2))).toBeFalse();
  }
});

test("manual reversal preserves the opening and both halves reach their stops at different frame rates", () => {
  for (const dt of [1 / 120, 1 / 31, 0.1]) {
    const door = new SouthDoor();
    expect(door.phase).toBe("open");
    expect(door.toggle(away)).toBeTrue();
    for (let i = 0; i < Math.floor(1.8 / dt); i++) door.advance(dt, away);
    expect(door.phase).toBe("closing");
    const gap = door.openness;
    expect(gap).toBeGreaterThan(0.49);
    expect(gap).toBeLessThan(0.56);
    expect(door.toggle(away)).toBeTrue();
    expect(door.phase).toBe("opening");
    expect(door.openness).toBe(gap);
    door.advance(dt, away);
    expect(door.openness).toBeGreaterThan(gap);
    door.toggle(away);
    settle(door, dt);
    expect(door.phase).toBe("closed");
    expect(door.openness).toBe(0);
    door.open();
    settle(door, dt);
    expect(door.openness).toBe(1);
  }
});

test("the sensor rejects closing on a person and reverses before trapping an approaching player", () => {
  const door = new SouthDoor();
  const person = player(0, 0.87);
  expect(door.toggle(person)).toBeFalse();
  expect(door.phase).toBe("open");
  door.toggle(away);
  for (let i = 0; i < 19; i++) door.advance(0.1, away);
  const previous = door.openness;
  for (const side of [-1, 1]) {
    const edge = side * previous * foldedGap;
    expect(door.blocks(...offset(southGate, edge, 0), 0)).toBeTrue();
    expect(door.blocks(...offset(southGate, edge - side * 0.35, 0), 0)).toBeFalse();
  }
  door.advance(0.05, person);
  expect(door.phase).toBe("sensor");
  expect(door.openness).toBeGreaterThan(previous);
  expect(door.toggle(person)).toBeFalse();
  settle(door);
  expect(door.phase).toBe("open");
});

test("walking, saves, landing and the lintel agree with the moving south gate from either side", () => {
  const before = streetMap();
  setStreets(district);
  try {
    for (const side of [-1, 1]) {
      const through = { ...initial(), ...player(0, 0) };
      const saved = JSON.stringify({ v: 1, ...through });
      expect(readSave(saved)).toBeDefined();
      const st = {
        ...initial(),
        ...player(0, 4 * side),
        yaw: -southGate[2] + (side < 0 ? -Math.PI : 0),
      };
      expect(allowed(st.x, st.z)).toBeTrue();
      expect(allowed(...offset(southGate, 3.6 * side, 0))).toBeFalse();
      southDoor.toggle(st);
      settle(southDoor);
      expect(allowed(through.x, through.z)).toBeFalse();
      expect(readSave(saved)).toBeUndefined();
      expect(allowed(through.x, through.z, 2.2)).toBeTrue();
      expect(allowed(through.x, through.z, 3)).toBeFalse();
      const above = { ...through, altitude: 2.2, flying: true };
      expect(landOrFly(above)).toBeFalse();
      for (let i = 0; i < 20; i++) move(st, 0.08, 1, 0, 0, true);
      expect(side * southSide(st.x, st.z)).toBeGreaterThan(0.6);
      expect(gateSensor(st)).toBeTrue();
      expect(southDoor.toggle(st)).toBeTrue();
      settle(southDoor);
      expect(landOrFly(above)).toBeTrue();
      for (let i = 0; i < 12; i++) move(st, 0.08, 1, 0, 0);
      expect(side * southSide(st.x, st.z)).toBeLessThan(-3);
    }
  } finally {
    southDoor.open();
    settle(southDoor);
    setStreets(before);
  }
});

// Builder normalises Sculta parts to a one-metre bounding box before instancing.
// Inspect the actual matrices at both detail levels without a GPU or a canvas.
test("the two instanced batches keep both motor heads aligned with the wheels and ribs", () => {
  const plain = new MeshBasicMaterial();
  const block = new BoxGeometry();
  const column = new CylinderGeometry(0.5, 0.5, 1);
  const lib = {
    geometry: new Map<string, BoxGeometry | CylinderGeometry>([
      ["block", block],
      ["column", column],
    ]),
    materials: { plain },
  } as unknown as Library;
  for (const low of [true, false]) {
    const { root, pose } = grille(lib, low);
    expect(root.children).toHaveLength(2);
    const m = new Matrix4();
    for (const open of [0, 0.38, 0.77, 1]) {
      const { gap, pitch } = lattice(open);
      pose(open);
      const motors: number[] = [],
        axles: number[] = [];
      let links = 0;
      for (const mesh of root.children) {
        if (!(mesh instanceof InstancedMesh)) throw Error("Missing south gate instances");
        const revision = mesh.instanceMatrix.version;
        pose(open);
        expect(mesh.instanceMatrix.version).toBe(revision);
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m);
          const a = m.elements;
          if (mesh.geometry === block && Math.abs(a[0] - motorWidth) < 0.00001 && a[5] > 1)
            motors.push(a[12]);
          if (mesh.geometry === column && Math.abs(a[0] - 0.178) < 0.00001) axles.push(a[12]);
          if (mesh.geometry === block && Math.abs(a[4]) > 0.05) {
            links++;
            expect(Math.hypot(a[4], a[5])).toBeCloseTo(link, 5);
            expect(Math.abs(a[4])).toBeCloseTo(pitch, 5);
          }
        }
      }
      expect(links).toBe(8 * ribs);
      expect(motors).toHaveLength(2);
      expect(axles).toHaveLength(4);
      for (const dir of [-1, 1]) {
        const motor = motors.find((x) => Math.sign(x) === dir)!;
        expect(dir * motor - motorWidth / 2).toBeCloseTo(gap, 5);
        const wheels = axles.filter((x) => Math.sign(x) === dir);
        expect((wheels[0]! + wheels[1]!) / 2).toBeCloseTo(motor, 5);
      }
    }
  }
});
