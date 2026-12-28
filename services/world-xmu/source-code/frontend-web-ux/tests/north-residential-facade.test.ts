import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus, cube } from "../src/pages/home/campus";
import { northHousing } from "../src/pages/home/east-plan";
import { Game } from "../src/pages/home/game";
import { northTowers } from "../src/pages/home/north-towers";
import { terrainHeight } from "../src/pages/home/relief";

const [x, z, yaw, width, depth] = northHousing[2]!;
const center = new T.Vector3(x, terrainHeight(x, z), z);
const up = new T.Vector3(0, 1, 0);
const eye = new T.Vector3(850.8383278, 27.0685891, -302.2233239);
const face = depth / 2 + 1.987;
const row = 3.1;
const frontage = width * 0.123;
const bay = width * 0.137;
const facadePoint = (u: number, y: number, v: number) =>
  new T.Vector3(u, y, v).applyAxisAngle(up, yaw).add(center);

function firstHit(scene: T.Object3D[], u: number, y: number, v: number) {
  const direction = facadePoint(u, y, v).sub(eye);
  const ray = new T.Raycaster(eye, direction.clone().normalize(), 0.001, direction.length() + 0.08);
  return ray.intersectObjects(scene, true)[0];
}

function hitColor(hit: T.Intersection<T.Object3D> | undefined) {
  expect(hit?.object).toBeInstanceOf(T.InstancedMesh);
  const mesh = hit!.object as T.InstancedMesh;
  return new T.Color().fromBufferAttribute(mesh.instanceColor!, hit!.instanceId!).getHex();
}

const model = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
const stock = await new GLTFLoader().parseAsync(await model.arrayBuffer(), "");
gradeBuildings(stock.scene);
stock.scene.updateMatrixWorld(true);

for (const high of [false, true])
  test(`324 visible bays vary within the shared box batches · high=${high}`, () => {
    const scene = new T.Scene();
    const game = new Game();
    const c = Campus.forWorld(scene, game, high);
    northTowers(c, terrainHeight);
    c.flush();
    scene.updateMatrixWorld(true);
    expect(game.obstacles).toHaveLength(7);
    const meshes = scene.children as T.InstancedMesh[];
    expect(meshes).toHaveLength(4);
    expect(meshes.every((mesh) => mesh instanceof T.InstancedMesh && mesh.geometry === cube)).toBe(
      true,
    );
    expect(new Set(meshes.map((mesh) => mesh.material)).size).toBe(1);
    expect(meshes.flatMap((mesh) => mesh.userData.roofs ?? []).length).toBe(39);

    const loaded = [stock.scene, scene];
    // The entry-facing lower rail, pale mullion and two differently tinted
    // adjacent panes win real sight rays in front of the original GLB.
    const full = bay;
    const level = row + 1.965;
    const pane = frontage / 4;
    expect(hitColor(firstHit(loaded, full, row + 0.62, face))).toBe(0x967d6e);
    expect(hitColor(firstHit(loaded, full, level, face - 0.028))).toBe(0xb5a394);
    expect(hitColor(firstHit(loaded, full - pane / 2, level, face))).toBe(0x8c9d9f);
    expect(hitColor(firstHit(loaded, full + pane / 2, level, face))).toBe(0xabb8b6);

    // The open balcony still shows its original glazing at the back.
    expect(firstHit(loaded, -bay, level, face)).toBeUndefined();
    const back = firstHit(loaded, -bay, level, depth / 2 + 0.15);
    expect(back).toBeDefined();
    expect(hitColor(back)).toBe(hitColor(firstHit([stock.scene], -bay, level, depth / 2 + 0.15)));

    // A partially enclosed bay keeps half the projected opening clear.
    const half = -3 * bay;
    expect(firstHit(loaded, half - pane / 2, level, face)).toBeUndefined();
    expect(hitColor(firstHit(loaded, half + pane / 2, level, face))).toBe(0xbec6c1);

    // The added facade finishes stay above the entrance and within
    // the outer edge of the original balcony slab.
    const palette = [
      0x967d6e, 0xb5a394, 0xb0a28f, 0xd4c9b7, 0x8c9d9f, 0xabb8b6, 0x6c8284, 0xbec6c1,
    ];
    const matrix = new T.Matrix4();
    const color = new T.Color();
    const unit = new T.Box3(new T.Vector3(-0.5, -0.5, -0.5), new T.Vector3(0.5, 0.5, 0.5));
    const toLocal = new T.Matrix4()
      .makeRotationY(-yaw)
      .multiply(new T.Matrix4().makeTranslation(-center.x, -center.y, -center.z));
    let details = 0;
    for (const mesh of meshes)
      for (let i = 0; i < mesh.count; i++) {
        mesh.getColorAt(i, color);
        if (!palette.includes(color.getHex())) continue;
        mesh.getMatrixAt(i, matrix);
        const local = unit.clone().applyMatrix4(matrix.premultiply(toLocal));
        expect(local.min.y).toBeGreaterThanOrEqual(3);
        expect(local.max.z).toBeLessThan(13.035);
        expect(local.min.z).toBeGreaterThan(depth / 2);
        details++;
      }
    expect(details).toBeGreaterThan(180);
  });
