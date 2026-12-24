import { expect, test } from "bun:test";
import * as T from "three";
import { concertDoor, concertPiers, concertPots, concertFront } from "../../src/districts";
import { navigation } from "../../src/navigation";
import { findPlace } from "../../src/places";
import { local, inverse } from "../../src/survey";
import { Model, readComponents } from "../../src/kit";
import { westernCampus } from "../../src/west";
import { plantSchedule } from "../../src/planting";

const kit = await readComponents(
  await Bun.file(new URL("../../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
);
const { obstacles } = plantSchedule(
  await Bun.file(new URL("../../src/assets/planting.bin", import.meta.url)).arrayBuffer(),
);
const map = navigation(obstacles);
const shell = new Model();
westernCampus(shell);
const { root } = shell.build(kit, new T.MeshBasicMaterial());
function hit(u: number, y: number, v: number, up = false) {
  const p = local(concertDoor, u, v);
  const a = concertDoor.yaw;
  const ray = new T.Raycaster(
    new T.Vector3(p.x, y, p.z),
    up ? new T.Vector3(0, 1, 0) : new T.Vector3(-Math.sin(a), 0, -Math.cos(a)),
    0,
    24,
  );
  const found = ray.intersectObject(root, true)[0];
  if (!found) throw Error("No auditorium surface");
  return found;
}
test("013 is a glazed threshold between two round columns, with three piers per wing", () => {
  expect(concertPiers.filter((p) => p.round)).toHaveLength(2);
  expect(concertPiers.filter((p) => !p.round)).toHaveLength(6);
  for (const p of [...concertPiers, ...concertPots]) expect(map.walk(p.x, p.z, 0)).toBe(false);
  const centre = hit(0.51, 1.63, 6);
  expect(6 - centre.distance).toBeCloseTo(0.2985, 2);
  const ceiling = hit(0, 1.65, 1.95, true);
  expect(ceiling.point.y).toBeCloseTo(concertFront.soffit, 2);
  const q = local(concertDoor, 0, 1.95);
  expect(map.air(q.x, q.z, concertFront.soffit + 0.1)).toBe(false);
  expect(map.walk(q.x, q.z, 0.46)).toBe(true);
  for (const side of [-1, 1]) {
    const front = hit(side * 1.98, 1.62, 7);
    expect(7 - front.distance).toBeGreaterThan(2.82);
    expect(map.walk(front.point.x, front.point.z, 0)).toBe(false);
  }
});
test("013 map stop faces the title, with an uninterrupted walk to glass and back", () => {
  const place = findPlace("陳華春音樂廳")!;
  expect(place.code).toBe("concert");
  expect(place.spawn.yaw).toBeCloseTo(concertDoor.yaw, 5);
  expect(inverse(concertDoor, place.spawn).x).toBeCloseTo(0, 5);
  for (let z = 0.9; z <= 22; z += 0.1) {
    const p = local(concertDoor, 0, z);
    expect(map.walk(p.x, p.z, 0.46)).toBe(true);
  }
  const panel = local(concertDoor, 0, 0.3);
  expect(map.walk(panel.x, panel.z, 0)).toBe(false);
});
