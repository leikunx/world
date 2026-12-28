import { expect, test } from "bun:test";
import {
  Box3,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Scene,
  Vector3,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { haiyunEastStops } from "../src/pages/home/haiyun-east-stops";
import { haiyunNeighbors } from "../src/pages/home/haiyun-neighbors";
import { traceSteps } from "../src/pages/home/walking-exit";

const material = new MeshBasicMaterial();

// Extract nearby instances from both the graded Blender model and the same
// Campus batches used in the world, for small rays at standing height.
function around(root: Object3D, center: Vector3) {
  const close = new Box3().setFromCenterAndSize(
    center.clone().add(new Vector3(0, 1.25, 0)),
    new Vector3(5.8, 3.2, 5.8),
  );
  const pieces: Mesh[] = [];
  const matrix = new Matrix4();
  const bounds = new Box3();
  root.traverse((node) => {
    if (!(node instanceof InstancedMesh)) return;
    const geometry = node.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    for (let index = 0; index < node.count; index++) {
      node.getMatrixAt(index, matrix);
      matrix.premultiply(node.matrixWorld);
      if (!bounds.copy(geometry.boundingBox!).applyMatrix4(matrix).intersectsBox(close)) continue;
      const piece = new Mesh(geometry, material);
      piece.matrixWorld.copy(matrix);
      pieces.push(piece);
    }
  });
  return pieces;
}

test("all 39 Haiyun east exteriors show their closed leaves, pulls and fixed sidelights", async () => {
  const expected = Array.from({ length: 39 }, (_, i) => "E" + String(i + 1).padStart(2, "0"));
  expect(haiyunEastStops.map<string>(({ id }) => id).sort()).toEqual(expected);
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: buildings } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(buildings);
  buildings.updateMatrixWorld(true);
  for (const high of [false, true]) {
    const game = new Game();
    const scene = new Scene();
    const campus = Campus.forWorld(scene, game, high);
    haiyunNeighbors(campus);
    campus.flush();
    for (const { id, door, walk, top, yaw, width } of haiyunEastStops) {
      const origin = new Vector3(door.x, top, door.z);
      const outward = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const across = new Vector3(outward.z, 0, -outward.x);
      const point = (u: number, y: number, v: number) =>
        origin
          .clone()
          .addScaledVector(across, u)
          .addScaledVector(outward, v)
          .add(new Vector3(0, y, 0));
      const project = (p: Vector3) => p.clone().sub(origin).dot(outward);
      const old = around(buildings, origin);
      const original = new Set<Object3D>(old);
      const live = around(scene, origin);
      const all = [...old, ...live];
      const opening = width - 0.51;
      const ray = new Raycaster();

      function look(u: number, y: number, offset = 0) {
        const eye = point(u + offset, y, 2.4);
        ray.set(eye, point(u, y, 0.18).sub(eye).normalize());
        return ray.intersectObjects(all, false)[0]!;
      }
      for (const side of [-1, 1]) {
        const handle = look(side * 0.143, 1.071, side * 0.78);
        expect(original.has(handle.object), id).toBe(false);
        expect(project(handle.point), id).toBeCloseTo(0.204, 3);
        // The bar is raised clear of the glass with a mount at either end.
        const beneathGrip = point(side * 0.143, 1.071, 0.151);
        ray.set(beneathGrip, outward.clone().negate());
        const pane = ray.intersectObjects(all, false)[0]!;
        expect(original.has(pane.object), id).toBe(true);
        expect(project(pane.point), id).toBeCloseTo(0.056, 2);
        const inverse = new Matrix4();
        for (const height of [0.943, 1.199]) {
          const glass = point(side * 0.143, height, project(pane.point));
          const behindGrip = point(side * 0.143, height, 0.177);
          const attached = live.some((piece) => {
            inverse.copy(piece.matrixWorld).invert();
            const bounds = piece.geometry.boundingBox!;
            return (
              bounds.containsPoint(behindGrip.clone().applyMatrix4(inverse)) &&
              bounds.containsPoint(glass.clone().applyMatrix4(inverse))
            );
          });
          expect(attached, id).toBe(true);
        }
        const light = side * opening * 0.39;
        expect(original.has(look(light, 1.071).object), id).toBe(true);
        expect(original.has(look(light, 0.33).object), id).toBe(false);
        expect(project(look(side * 0.043, 0.7).point), id).toBeGreaterThan(0.137);
        if (id >= "E16" && id <= "E30") {
          const jamb = look(side * opening * 0.34, 1.071);
          expect(original.has(jamb.object), id).toBe(false);
          expect(project(jamb.point), id).toBeCloseTo(0.141, 3);
        }

        // Under the fixed pane, only the tiled row has the continuous sill.
        ray.set(point(light, 0.4, 0.21), new Vector3(0, -1, 0));
        const sideHeight = ray.intersectObjects(all, false)[0]!.point.y;
        expect(sideHeight, id).toBeCloseTo(top + (id >= "E35" ? 0.013 : 0), 2);
      }
      const seam = look(0, 0.7);
      expect(original.has(seam.object), id).toBe(true);
      expect(project(seam.point), id).toBeLessThan(0.117);
      expect(original.has(look(0, 2.7).object), id).toBe(true);

      ray.set(point(0, 0.4, 0.21), new Vector3(0, -1, 0));
      const sill = ray.intersectObjects(all, false)[0]!;
      expect(sill.point.y, id).toBeCloseTo(top + 0.013, 3);

      const landing = point(0, 0, 0.52);
      const wall = point(0, 0, 0.1);
      expect(game.solid(landing.x, landing.z, 0.34), id).toBe(false);
      expect(game.solid(wall.x, wall.z, 0.34), id).toBe(true);
      expect(game.walks?.sample(landing.x, landing.z)?.y, id).toBeCloseTo(top, 3);
      expect(traceSteps(game, walk, landing, true), id).not.toBeNull();
    }
  }
});
