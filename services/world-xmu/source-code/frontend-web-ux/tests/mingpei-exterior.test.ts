import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { sportsHalls } from "../src/pages/home/sports-halls";

async function exterior() {
  const c = new Campus(new T.Scene(), new Game());
  sportsHalls(c);
  c.place(-1140, -234, -0.42);
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  const baked: T.Mesh[] = [];
  const matrix = new T.Matrix4();
  const center = new T.Vector3();
  const axis = new T.Vector3(0, 1, 0);
  const origin = new T.Vector3(c.ox, 0, c.oz);
  scene.traverse((batch) => {
    if (!(batch instanceof T.InstancedMesh) || batch.userData.kind !== "block") return;
    for (let i = 0; i < batch.count; i++) {
      batch.getMatrixAt(i, matrix);
      center.setFromMatrixPosition(matrix).sub(origin).applyAxisAngle(axis, -c.axis);
      if (Math.abs(center.x) > 21 || center.z < 16 || center.z > 27) continue;
      const mesh = new T.Mesh(batch.geometry, batch.material);
      mesh.matrixWorld.copy(matrix);
      baked.push(mesh);
    }
  });
  const [geometry, source] = [...c.bins].find(
    ([shape]) => shape.name === "mingpei-exterior-finish",
  )!;
  expect(source).toHaveLength(65);
  expect(source.every((part) => !part.rooftop)).toBe(true);
  const finish = source.map((part) => {
    const mesh = new T.Mesh(geometry, geometry.userData.finish);
    mesh.matrixWorld.copy(part.matrix);
    return mesh;
  });
  return { c, baked, finish };
}

test("明培体育馆 · both sides of each nosing meet the baked tread", async () => {
  const { c, baked, finish } = await exterior();
  const base = terrainHeight(c.ox, c.oz);
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(), 0, 0.15);
  for (const x of [-14.4, 14.4]) {
    for (let step = 0; step < 24; step++) {
      const front = (step < 12 ? 26.3625 : 22.2425) - (step % 12) * 0.29;
      const y = base + ((step + 1) * 4.36) / 24;
      const top = c.project(x, front - 0.035);
      ray.ray.origin.set(top.x, y + 0.09, top.z);
      ray.ray.direction.set(0, -1, 0);
      const original = ray.intersectObjects(baked)[0]!;
      const edge = ray.intersectObjects(finish)[0]!;
      expect(Math.abs(original.point.y - y)).toBeLessThan(0.001);
      expect(edge.point.y - original.point.y).toBeGreaterThan(0.004);
      expect(edge.point.y - original.point.y).toBeLessThan(0.012);
      expect(c.game.walks?.sample(top.x, top.z)?.y).toBeCloseTo(y, 3);

      const face = c.project(x, front + 0.075);
      ray.ray.origin.set(face.x, y - 0.02, face.z);
      ray.ray.direction.set(-Math.sin(c.axis), 0, -Math.cos(c.axis));
      const rise = ray.intersectObjects(baked)[0]!;
      const lip = ray.intersectObjects(finish)[0]!;
      expect(rise.distance - lip.distance).toBeGreaterThan(0.005);
      expect(rise.distance - lip.distance).toBeLessThan(0.014);
    }
  }

  for (const x of [-18.31, -10.49, 10.49, 18.31]) {
    for (const [z, y] of [
      [24.62 + 0.545 * Math.sin(0.56), 1.5 + 0.545 * Math.cos(0.56)],
      [22.56, 3.125],
      [20.5 + 0.545 * Math.sin(0.56), 3.68 + 0.545 * Math.cos(0.56)],
      [18.44, 5.305],
    ] as const) {
      const p = c.project(x, z);
      ray.ray.origin.set(p.x, base + y + 0.09, p.z);
      ray.ray.direction.set(0, -1, 0);
      const wall = ray.intersectObjects(baked)[0]!;
      const coping = ray.intersectObjects(finish)[0]!;
      expect(coping.point.y - wall.point.y).toBeGreaterThan(0.006);
      expect(coping.point.y - wall.point.y).toBeLessThan(0.014);
    }
  }

  for (const localX of [-14.4, 0, 14.4]) {
    const { x, z } = c.project(localX, 17.24);
    const y = base + 4.36;
    ray.ray.origin.set(x, y + 0.09, z);
    ray.ray.direction.set(0, -1, 0);
    expect(ray.intersectObjects(baked)[0]?.point.y).toBeCloseTo(y, 3);
    expect(ray.intersectObjects(finish)[0]?.point.y).toBeCloseTo(y + 0.009, 3);
    expect(c.game.walks?.sample(x, z)?.y).toBeCloseTo(y, 3);
    expect(c.game.solid(x, z, 0.32)).toBe(false);
  }
});

test("明培体育馆 · each game guide sits on the outer face of a concourse pier", async () => {
  const { c, baked } = await exterior();
  c.scene.updateMatrixWorld(true);
  const guides = c.scene.children.filter((mesh) => mesh.name === "mingpei-courts");
  expect(guides).toHaveLength(2);
  for (const guide of guides) {
    const outward = new T.Vector3(Math.sin(c.axis), 0, Math.cos(c.axis));
    const ray = new T.Raycaster(
      guide.position.clone().addScaledVector(outward, 0.05),
      outward.negate(),
      0,
      0.1,
    );
    expect(ray.intersectObject(guide)[0]?.distance).toBeCloseTo(0.05, 3);
    expect(ray.intersectObjects(baked)[0]?.distance).toBeCloseTo(0.06, 3);
  }
});
