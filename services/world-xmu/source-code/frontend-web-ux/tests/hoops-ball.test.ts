import { expect, test } from "bun:test";
import * as T from "three";
import { createHoopsBall, hoopsHand } from "../src/pages/home/hoops-ball";
import { ballRadius, createHoopsBallPhysics, yanwuHoop } from "../src/pages/home/hoops-physics";

test("the basketball preserves its center from hand to release and its shadow follows the floor", () => {
  const scene = new T.Scene();
  const ball = createHoopsBall(scene);
  const root = scene.getObjectByName("Basketball set")!;
  const appearance = root.getObjectByName("Basketball")!;
  const shadow = root.getObjectByName("Basketball floor shadow") as T.Mesh<
    T.CircleGeometry,
    T.MeshBasicMaterial
  >;
  const physical = createHoopsBallPhysics();
  expect(root.visible).toBe(false);
  ball.show(physical);
  expect(root.visible).toBe(true);
  expect(appearance.position.toArray()).toEqual([
    physical.position.x,
    physical.position.y,
    physical.position.z,
  ]);
  expect(shadow.position.y).toBeGreaterThan(physical.floor + 0.062);
  const contactOpacity = shadow.material.opacity;
  const contactWidth = shadow.scale.x;
  expect(physical.pickup(physical.position.x, physical.position.z)).toBe(true);
  const held = hoopsHand({ ...yanwuHoop.spot, yaw: 0 }, physical.floor);
  ball.show({ position: held, floor: physical.floor });
  expect(physical.throwBall(held, { x: 0, y: 6, z: -4 })).toBe(true);
  ball.show(physical);
  expect(appearance.position.toArray()).toEqual(held.toArray());
  expect(shadow.material.opacity).toBeLessThan(contactOpacity);
  expect(shadow.scale.x).toBeGreaterThan(contactWidth);
  physical.step(1 / 30);
  ball.show(physical);
  expect(appearance.rotation.x).toBe(physical.rotation.x);
  expect(shadow.position.x).toBe(physical.position.x);
  expect(shadow.position.z).toBe(physical.position.z);
  expect(appearance.position.y).toBeGreaterThan(held.y);
  ball.dispose();
});

test("the ball has shallow seams and disposes its detached meshes exactly once", () => {
  const scene = new T.Scene();
  const registered: T.Object3D[] = [];
  scene.userData.lightAddedMeshes = (mesh: T.Object3D) => registered.push(mesh);
  const ball = createHoopsBall(scene);
  const root = scene.getObjectByName("Basketball set")!;
  const appearance = root.getObjectByName("Basketball")!;
  expect(registered).toEqual([appearance]);
  const cover = appearance.children[0] as T.Mesh<T.SphereGeometry>;
  const seams = appearance.children[1] as T.Mesh<T.BufferGeometry>;
  expect(cover.geometry.parameters.radius).toBe(ballRadius);
  const point = new T.Vector3().fromBufferAttribute(seams.geometry.getAttribute("position"), 0);
  const normal = new T.Vector3().fromBufferAttribute(seams.geometry.getAttribute("normal"), 0);
  expect(point.length()).toBeLessThan(ballRadius + 0.002);
  expect(normal.dot(point)).toBeGreaterThan(0);
  let released = 0;
  root.traverse((child) => {
    if (!(child instanceof T.Mesh)) return;
    child.geometry.addEventListener("dispose", () => released++);
    (child.material as T.Material).addEventListener("dispose", () => released++);
  });
  ball.show({ position: { x: 0, y: 1, z: 0 }, floor: 0 });
  ball.hide();
  expect(root.visible).toBe(false);
  expect(released).toBe(0);
  ball.dispose();
  ball.dispose();
  expect(scene.children).toHaveLength(0);
  expect(released).toBe(6);
});
