import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { qinyeCanteen } from "../src/pages/home/dining";
import { Game, distance } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";

const base = terrainHeight(-462, -411);
const top = base + 4.06;
function exterior() {
  const g = new Game();
  const c = new Campus(new T.Scene(), g);
  c.lot = "勤业餐厅";
  qinyeCanteen(c);
  return { c, g };
}

test("勤业餐厅 · climb, turn by the closed door, follow the rail and walk down", () => {
  const { c, g } = exterior();
  const foot = { x: -450.11, z: -387.17 };
  expect(g.walkTo(foot, -1.141343)).toBe(true);
  const ground = g.height;
  function move(u: number, v: number, running = false, steps = 450) {
    const p = c.project(u, v);
    for (let i = 0; i < steps && distance(p, g.player) > 0.068; i++) {
      g.view = Math.atan2(p.x - g.player.x, g.player.z - p.z);
      const y = g.height;
      g.tick(1 / 60, 0, Math.min(1, distance(p, g.player) * 2.5), running, false);
      expect(Math.abs(g.height - y)).toBeLessThan(0.245);
    }
    return distance(p, g.player);
  }

  expect(move(14.5, 16.93)).toBeLessThan(0.075);
  expect(g.height).toBeGreaterThan(ground + 0.7);
  expect(move(7.35, 17.08)).toBeLessThan(0.075);
  expect(g.height).toBeCloseTo(top, 3);
  expect(move(6.86, 16.06, false, 120)).toBeGreaterThan(0.53);
  expect(g.height).toBeCloseTo(top, 3);

  expect(move(5.18, 18.64)).toBeLessThan(0.075);
  expect(move(3.92, 18.64, true, 80)).toBeGreaterThan(0.95);
  expect(move(5.4, 19.77, true, 80)).toBeGreaterThan(0.7);
  expect(g.height).toBeCloseTo(top, 3);
  expect(move(8.04, 18.57)).toBeLessThan(0.075);
  expect(move(9.22, 18.91, true, 100)).toBeGreaterThan(0.78);
  expect(g.height).toBeCloseTo(top, 3);

  expect(move(7.56, 16.99)).toBeLessThan(0.075);
  expect(move(13.9, 16.93)).toBeLessThan(0.075);
  expect(move(20.23, 17.31)).toBeLessThan(0.075);
  expect(g.height).toBeCloseTo(ground, 1);
});

test("勤业餐厅 · both reviewed upper foot positions survive save restoration", () => {
  for (const [x, z] of [
    [-463.26, -393.47],
    [-464.13, -391.39],
  ] as const) {
    const { g } = exterior();
    const state = g.snapshot();
    Object.assign(state.player, { x, z, yaw: -1.13384 });
    state.driving = false;
    g.restore(state);
    expect(g.player.x).toBeCloseTo(x, 5);
    expect(g.player.z).toBeCloseTo(z, 5);
    expect(g.height).toBeCloseTo(top, 3);
  }
});

test("勤业餐厅 · the new walkable ledge joins the graded Blender top tread", async () => {
  const { c, g } = exterior();
  const { scene } = await new GLTFLoader().parseAsync(
    await Bun.file(new URL("../public/assets/siming.glb", import.meta.url)).arrayBuffer(),
    "",
  );
  gradeBuildings(scene);
  const original: T.Mesh[] = [];
  const runtime: T.Mesh[] = [];
  const matrix = new T.Matrix4();
  const center = new T.Vector3();
  const origin = new T.Vector3(c.ox, 0, c.oz);
  const up = new T.Vector3(0, 1, 0);
  const material = new T.MeshBasicMaterial();
  function retain(list: T.Mesh[], shape: T.BufferGeometry, transform: T.Matrix4) {
    center.setFromMatrixPosition(transform).sub(origin).applyAxisAngle(up, -c.axis);
    if (center.x < 4.2 || center.x > 17 || center.z < 15.0 || center.z > 19.45) return;
    const mesh = new T.Mesh(shape, material);
    mesh.matrixWorld.copy(transform);
    list.push(mesh);
  }
  scene.traverse((batch) => {
    if (!(batch instanceof T.InstancedMesh)) return;
    for (let i = 0; i < batch.count; i++) {
      batch.getMatrixAt(i, matrix);
      retain(original, batch.geometry, matrix);
    }
  });
  for (const [shape, items] of c.bins)
    for (const { matrix } of items) retain(runtime, shape, matrix);
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.18);
  for (const [u, v] of [
    [5.12, 18.82],
    [6.1, 19.02],
    [8.49, 16.96],
    [8.72, 16.96],
  ]) {
    const p = c.project(u!, v!);
    const y = g.walks?.sample(p.x, p.z)?.y;
    expect(y).toBeDefined();
    ray.ray.origin.set(p.x, top + 0.1, p.z);
    const hit = ray.intersectObjects([...original, ...runtime])[0]!;
    expect(Math.abs(hit.point.y - y!)).toBeLessThan(0.015);
  }

  const look = c.project(6.55, 17.68);
  ray.ray.origin.set(look.x, top + 1.29, look.z);
  ray.ray.direction.set(-Math.sin(c.axis), 0, -Math.cos(c.axis));
  ray.far = 2;
  const door = ray.intersectObjects([...original, ...runtime])[0]!;
  expect(door.distance).toBeGreaterThan(1.38);
  expect(door.distance).toBeLessThan(1.52);
  expect(runtime.includes(door.object as T.Mesh)).toBe(true);

  // The low outer rail protects the deck without standing in the line
  // from the turning spot to the mapped road bend below.
  const view = c.project(5.55, 18.6);
  const road = new T.Vector3(-472.7, terrainHeight(-472.7, -383.3) + 0.16, -383.3);
  ray.ray.origin.set(view.x, top + 1.65, view.z);
  ray.far = road.distanceTo(ray.ray.origin);
  ray.ray.direction.copy(road).sub(ray.ray.origin).normalize();
  expect(ray.intersectObjects(runtime)).toHaveLength(0);
});
