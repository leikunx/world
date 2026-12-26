import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Raycaster, Vector3 } from "three";
import { artsModel } from "../src/campus/arts-model";
import {
  arcPoint,
  artsCanopy,
  artsCourt,
  artsPassage,
  artsSteps,
  gateFrame,
  westRuns,
} from "../src/pages/home/arts-plan";
import { frame, level, north, plaza, west, wings, type Frame } from "../src/pages/home/arts/axes";

const clay = new MeshLambertMaterial({ color: 0xfffdf5 });
const model = artsModel(clay);
model.group.updateMatrixWorld(true);

function heightAtPoint(p: { x: number; z: number }) {
  const ray = new Raycaster(new Vector3(p.x, 48, p.z), new Vector3(0, -1, 0));
  return ray.intersectObjects(model.pickables, false)[0]?.point.y;
}

function heightAt(axes: Frame, x: number, z: number) {
  return heightAtPoint(frame(axes, x, z));
}

function sightline(axes: Frame, from: [number, number], to: [number, number], y = 1.65) {
  const start = frame(axes, ...from);
  const end = frame(axes, ...to);
  const direction = new Vector3(end.x - start.x, 0, end.z - start.z);
  const ray = new Raycaster(
    new Vector3(start.x, y, start.z),
    direction.clone().normalize(),
    0,
    direction.length(),
  );
  return ray.intersectObjects(model.pickables, false);
}

test("地图楼群共用各翼轴线，保留内院和斜桥", () => {
  const bounds = new Box3();
  for (const mesh of model.pickables) bounds.expandByObject(mesh);
  expect(bounds.min.x).toBeGreaterThan(420);
  expect(bounds.min.z).toBeGreaterThan(330);
  expect(bounds.max.x).toBeLessThan(541);
  expect(bounds.max.z).toBeLessThan(444);
  for (const wing of wings) {
    const x = wing.letter === "E" ? 12 : (wing.bays[0]! + wing.bays[1]!) / 2;
    expect(heightAt(wing.at, x, -wing.depth / 2)).toBeCloseTo(level(wing.n), 4);
  }
  const eastStudio = wings.find((wing) => wing.letter === "E")!;
  expect(heightAt(eastStudio.at, 0, -5)).toBeCloseTo(level(eastStudio.n) - 0.1, 4);
  expect(heightAt(eastStudio.at, 0, 2)).toBeCloseTo(level(5), 4);
  const bridge = frame(north, -23.5, -36, Math.atan2(20, 18.5));
  expect(heightAt(bridge, 0, 12)).toBeCloseTo(level(4), 4);
  // The new survey puts the stone terrace, not a building, at this
  // location. Both courts remain open above their walking surfaces.
  expect(heightAt(north, 17, -24)).toBeCloseTo(level(1) + 1.92, 4);
  expect(heightAt(north, 24, -24)).toBeCloseTo(plaza, 4);
  expect(heightAt(north, 47, -24)).toBeUndefined();
  expect(heightAt(north, 6.7, -28.69)).toBeCloseTo(level(1) + 4.8, 4);
  expect(heightAt(north, 17, -31)).toBeCloseTo(level(3), 4);
  // The new outside flight occupies the east end of the longer line. It
  // should be visible beyond the passage, never through the bridge itself.
  const first = sightline(bridge, [-4.1, 9], [4.1, 9], level(2) + 1.7)[0]!;
  expect(first.distance).toBeGreaterThan(4.1 + 3.32 / 2);
  const localX =
    (first.point.x - north.x) * Math.cos(north.yaw) -
    (first.point.z - north.z) * Math.sin(north.yaw);
  expect(localX).toBeCloseTo(-15.47, 3);
  expect(sightline(bridge, [-4.1, 9], [4.1, 9], plaza + 1.7)).toHaveLength(0);
  expect(sightline(bridge, [-4.1, 13], [4.1, 13], level(2) + 1.7)).toHaveLength(0);
  expect(heightAt(west, 14, 21.42)).toBeCloseTo(18.31, 4);
});

test("地图在西院弧阶两侧保留两跑踏步、歇台和斜方门", () => {
  for (const lane of [0.25, 0.75]) {
    for (const band of westRuns) {
      const steps = band.count ? [1, Math.ceil(band.count / 2), band.count] : [0];
      for (const step of steps) {
        const t = band.count ? (step - 0.5) / band.count : 0.5;
        expect(heightAtPoint(arcPoint(band, t, lane))).toBeCloseTo(
          (band.at + step) * artsSteps.rise,
          4,
        );
      }
    }
  }
  expect(heightAt(gateFrame, 0, 0)).toBeCloseTo(plaza + 4.83, 4);
  expect(sightline(gateFrame, [0, 2], [0, -2], plaza + 1.65)).toHaveLength(0);
});

test("穿楼通道、卫生间和工作室门与独立圆檐入口保留净空", () => {
  const { u, east, west: entry, width } = artsPassage;
  expect(sightline(artsCourt, [u, entry], [u, east])).toHaveLength(0);
  for (const offset of [-width / 2 + 0.4, width / 2 - 0.4]) {
    expect(sightline(artsCourt, [u + offset, -1], [u + offset, -39])).toHaveLength(0);
  }
  const drive = u + 26.08;
  expect(sightline(west, [6.2, drive], [6.2, drive - 3.5])).toHaveLength(0);
  for (const x of [5.3, 23]) expect(sightline(west, [x, drive], [x, drive + 3.5])).toHaveLength(0);
  expect(sightline(west, [12, drive], [12, drive + 3.5])).not.toHaveLength(0);
  expect(heightAt(artsCourt, artsCanopy, -43.04)).toBeCloseTo(4.24, 4);
  expect(sightline(artsCourt, [artsCanopy, -46], [artsCanopy, -38])).toHaveLength(0);
});

test("沙盘着色和白模高亮共用可拾取几何", () => {
  const selected = new MeshLambertMaterial({ color: 0xe67648 });
  const geometry = model.pickables.map((mesh) => mesh.geometry);
  model.show(true, clay);
  expect(model.pickables.every((mesh) => mesh.instanceColor && mesh.material !== clay)).toBe(true);
  model.show(false, selected);
  expect(
    model.pickables.every((mesh) => mesh.instanceColor === null && mesh.material === selected),
  ).toBe(true);
  expect(model.pickables.map((mesh) => mesh.geometry)).toEqual(geometry);
  expect(model.group.children.length).toBeLessThanOrEqual(10);
  expect(model.pickables.reduce((sum, mesh) => sum + mesh.count, 0)).toBeLessThan(1500);
});

test("从斜桥下低阶回院坪有真实坡度，F 东侧折返梯与石台相连", () => {
  // Cast below the bridge and gallery to isolate the ground-level apron.
  function apron(z: number, x = -5.63, height = plaza + 1) {
    const p = frame(north, x, z);
    return new Raycaster(new Vector3(p.x, height, p.z), new Vector3(0, -1, 0)).intersectObjects(
      model.pickables,
      false,
    )[0]?.point.y;
  }
  for (const [i, z] of [-17.65, -18.01, -18.37, -19.06].entries())
    expect(apron(z)).toBeCloseTo(plaza - 0.14 * i, 4);
  for (const t of [0.02, 0.25, 0.5, 0.75, 0.98])
    expect(apron(-19.7 - 4.1 * t)).toBeCloseTo(plaza - 0.42 * (1 - t), 4);
  for (const i of [0, 4, 8]) {
    const z = -36 + (i + 0.5) * 0.324;
    expect(apron(z, -14.58, level(5) + 0.75)).toBeCloseTo(level(4) + (i + 1) * 0.192, 4);
    expect(apron(z, -12.58, level(5) + 0.75)).toBeCloseTo(level(5) - i * 0.192, 4);
  }
  expect(apron(-32, -10.6, level(2))).toBeCloseTo(level(1) + 1.92, 4);
});
