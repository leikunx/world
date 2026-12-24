import { test, expect } from "bun:test";
import * as T from "three";
import { isSaveData } from "../../backend-service/save";
import { Game } from "../src/pages/home/game";
import { nearbyCar } from "../src/pages/home/cars";
import { panels, shell } from "../src/pages/home/gt3-body";
import { coachwork, wheels } from "../src/pages/home/gt3";
import { createSportWheels } from "../src/pages/home/sport-wheels";

test("gate, legacy saves and changing the parked car use the same v1 pose", () => {
  const game = new Game();
  const original = game.snapshot();
  expect(original.carModel).toBe("gt3");
  const legacy = { ...original };
  delete legacy.carModel;
  expect(isSaveData(legacy)).toBe(true);
  expect(nearbyCar(null)).toBe("gt3");
  expect(nearbyCar(legacy)).toBe("gt3");
  expect(game.canEnter).toBe(true);
  for (const carModel of ["gt3", "electric"] as const) {
    const state = { ...original, carModel, visited: [0, 2] };
    expect(isSaveData(state)).toBe(true);
    game.restore(state);
    expect(nearbyCar(game)).toBe(carModel);
    expect(game.car).toEqual(original.car);
    expect(game.snapshot().visited).toEqual(state.visited);
    expect(game.snapshot().carModel).toBe(carModel);
    expect(nearbyCar(game.snapshot())).toBe(carModel);
  }
  for (const carModel of [0, null, "other", {}])
    expect(isSaveData({ ...original, carModel })).toBe(false);
  game.restore(legacy);
  expect(game.carModel).toBe("gt3");
  expect(game.snapshot()).toEqual(original);
  const away = { ...original, player: { ...original.player, x: -277, z: 290 } };
  expect(nearbyCar(away)).toBeUndefined();
  expect(nearbyCar({ ...away, driving: true })).toBe("gt3");
});

test("911 body fits the existing parking space with a continuous light strip and separate brakes", () => {
  const body = new T.Group();
  const brake = coachwork(body);
  const bounds = new T.Box3().setFromObject(body);
  expect(bounds.max.y).toBeCloseTo(1.279, 2);
  expect(bounds.min.y).toBeGreaterThan(0.09);
  expect(bounds.max.x).toBeCloseTo(-bounds.min.x, 4);
  expect(bounds.max.x).toBeLessThan(1.18);
  expect(Math.max(-bounds.min.z, bounds.max.z)).toBeLessThan(2.4);
  const stop = body.getObjectByName("Stop lights") as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  const tail = body.getObjectByName("Rear light strip") as T.Mesh<
    T.BufferGeometry,
    T.MeshBasicMaterial
  >;
  const off = stop.material.color.clone();
  const steady = tail.material.color.clone();
  brake(true);
  expect(stop.material.color.r).toBeGreaterThan(off.r);
  expect(tail.material.color).toEqual(steady);
  brake(false);
  expect(stop.material.color).toEqual(off);
  for (const side of [-1, 0, 1]) {
    const ray = new T.Raycaster(new T.Vector3(side * 0.58, 0.736, 3), new T.Vector3(0, 0, -1));
    expect(ray.intersectObjects(body.children)[0]?.object).toBe(tail);
  }
});

test("the painted shoulders behind both quarter windows face up without folds", () => {
  const skin = panels();
  shell(skin);
  const { geometry } = skin.paint.finish(new T.Group(), "Paint", new T.MeshBasicMaterial());
  const positions = geometry.getAttribute("position");
  const indices = geometry.getIndex()!;
  const triangle = new T.Triangle();
  const center = new T.Vector3();
  const normal = new T.Vector3();
  const sides = new Set<number>();
  for (let i = 0; i < indices.count; i += 3) {
    triangle.setFromAttributeAndIndices(
      positions,
      indices.getX(i),
      indices.getX(i + 1),
      indices.getX(i + 2),
    );
    const { x, y, z } = triangle.getMidpoint(center);
    // The glass ends above the rear axle. Check only the upper fender,
    // clear of the vertical sides, engine cover and rear bumper.
    if (Math.abs(x) < 0.59 || Math.abs(x) > 0.805 || y < 0.835 || z < 1.19 || z > 1.75) continue;
    sides.add(Math.sign(x));
    expect(triangle.getNormal(normal).y).toBeGreaterThan(0);
  }
  expect(sides.size).toBe(2);
});

test("front and rear tires share road speed despite different rolling radii", () => {
  const car = new T.Group();
  const turn = createSportWheels(car, wheels);
  const tires = car.getObjectByName("Sport tires") as T.InstancedMesh;
  const matrix = new T.Matrix4();
  expect(wheels.rear.z - wheels.front.z).toBeCloseTo(2.457, 3);
  tires.geometry.computeBoundingBox();
  for (let i = 0; i < 4; i++) {
    const axle = i < 2 ? wheels.front : wheels.rear;
    turn(0, 0);
    tires.getMatrixAt(i, matrix);
    const box = tires.geometry.boundingBox!.clone().applyMatrix4(matrix);
    expect(box.min.y).toBeCloseTo(0, 5);
    expect(box.max.x - box.min.x).toBeCloseTo(i < 2 ? 0.255 : 0.315, 4);
    turn(((Math.PI / 2) * axle.radius) / 0.37, 0);
    tires.getMatrixAt(i, matrix);
    const tread = new T.Vector3(0, 1, 0).transformDirection(matrix);
    expect(tread.z).toBeCloseTo(-1, 5);
  }
});
