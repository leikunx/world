import { expect, test } from "bun:test";
import * as T from "three";
import { Model, readComponents } from "../../src/kit";
import { teachingHalls } from "../../src/academic";
import { blocks, local, inverse, type Pose } from "../../src/survey";
import { support } from "../../src/landform";
import { navigation } from "../../src/navigation";
import { plantSchedule } from "../../src/planting";
import { Explorer, idle } from "../../src/player";

const asset = (f: string) =>
  Bun.file(new URL("../../src/assets/" + f, import.meta.url)).arrayBuffer();
const model = new Model();
teachingHalls(model);
const { root } = model.build(
  await readComponents(await asset("architecture.glb")),
  new T.MeshBasicMaterial(),
);
const nav = navigation(plantSchedule(await asset("planting.bin")).obstacles);
function surface(f: Pose, x: number, z: number, y: number, down = false) {
  const p = local(f, x, z);
  const direction = down
    ? new T.Vector3(0, -1, 0)
    : new T.Vector3(-Math.sin(f.yaw), 0, -Math.cos(f.yaw));
  const ray = new T.Raycaster(new T.Vector3(p.x, y, p.z), direction);
  return ray.intersectObject(root, true)[0]?.distance ?? Infinity;
}

test("014–017 · VT000 and the 2023 school film: all eight side bays have flat heads, and the corner galleries keep their bases", () => {
  for (const { front, width } of blocks) {
    const pitch = (width / 2 - 0.58 - 2.41) / 4;
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        for (const t of [0.21, 0.5, 0.79]) {
          const x = s * (2.41 + (i + t) * pitch);
          expect(surface(front, x, 3, 4.01)).toBeGreaterThan(4);
          expect(surface(front, x, 3, 4.41)).toBeLessThan(3.05);
        }
        expect(surface(front, s * (2.41 + i * pitch), 3, 1.5)).toBeLessThan(3.03);
      }
  }
});

test("the player and the visible sill agree, without adding a raised flight across the lawn", () => {
  for (const { front } of blocks) {
    for (const x of [-1.4, 0, 1.4])
      for (const z of [0.5, 0.76, 1.6, 2.25, 3.2, 5.7, 7.45]) {
        const p = local(front, x, z);
        const feet = support(p.x, p.z);
        expect(nav.walk(p.x, p.z, 0.24)).toBe(true);
        if (z < 0.8) {
          expect(feet).toBeGreaterThan(0.07);
          expect(feet).toBeLessThan(0.15);
          expect(0.5 - surface(front, x, z, 0.5, true)).toBeCloseTo(feet, 3);
        } else expect(feet).toBe(0);
      }
  }
});

test("the four thresholds can be reached and left on foot and by bicycle, and the glass stays closed", () => {
  for (const { front } of blocks)
    for (const mode of ["walk", "bike"] as const) {
      const visitor = new Explorer(nav, true);
      visitor.travel({ ...local(front, 0, 7.45), yaw: front.yaw, pitch: -0.14 });
      if (mode === "bike") visitor.cycle();
      expect(visitor.ride).toBe(mode);
      for (let i = 0; i < 220; i++) visitor.update({ ...idle(), forward: 1 }, 1 / 60);
      expect(visitor.blocked).toBe(true);
      const q = inverse(front, visitor);
      expect(q.z).toBeGreaterThan(0.23);
      expect(q.z).toBeLessThan(0.97);
      expect(visitor.feet).toBeCloseTo(0.108, 3);
      for (let i = 0; i < 130; i++) visitor.update({ ...idle(), forward: -1 }, 1 / 60);
      expect(inverse(front, visitor).z).toBeGreaterThan(3.2);
      expect(visitor.feet).toBeCloseTo(0, 4);
    }
});
