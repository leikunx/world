import { beforeAll, expect, test } from "bun:test";
import { Box3, Mesh, MeshStandardMaterial, PerspectiveCamera, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { frameChenPhoto } from "../src/pages/home/chen-photo";
import { chenCenter } from "../src/pages/home/chen-plaza";
import { terrainHeight } from "../src/pages/home/relief";

const letters = [new Box3(), new Box3(), new Box3(), new Box3()];
const sculpture: Box3[] = [];
const up = new Vector3(0, 1, 0);
const origin = new Vector3(chenCenter.x, terrainHeight(chenCenter.x, chenCenter.z), chenCenter.z);

beforeAll(async () => {
  const file = Bun.file(new URL("../public/assets/chen-jiageng.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  scene.updateMatrixWorld(true);
  scene.traverse((object) => {
    if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) return;
    sculpture.push(new Box3().setFromObject(object));
    if (object.material.name !== "Letters") return;
    const position = object.geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      const point = new Vector3(position.getX(i), position.getY(i), position.getZ(i));
      point.applyMatrix4(object.matrixWorld);
      const row = point.y > 2.23 ? 0 : point.y > 2 ? 1 : point.y > 1.56 ? 2 : 3;
      letters[row]!.expandByPoint(point);
    }
  });
});

function corners(box: Box3) {
  return [box.min.x, box.max.x].flatMap((x) =>
    [box.min.y, box.max.y].flatMap((y) => [box.min.z, box.max.z].map((z) => new Vector3(x, y, z))),
  );
}

for (const [width, height] of [
  [1440, 900],
  [390, 777],
  [320, 480],
  [812, 375],
] as const) {
  const label = width + " × " + height;
  const room = { height, top: 64, bottom: height - 112 };
  const camera = new PerspectiveCamera(40, width / height, 0.12, 2400);
  const projected = (points: Vector3[]) => {
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    return points.map((point) => {
      const { x, y } = point.applyAxisAngle(up, chenCenter.yaw).add(origin).project(camera);
      return { x: ((x + 1) * width) / 2, y: ((1 - y) * height) / 2 };
    });
  };
  function clearOfControls(points: { x: number; y: number }[]) {
    for (const { x, y } of points) {
      expect(x).toBeGreaterThanOrEqual(15);
      expect(x).toBeLessThanOrEqual(width - 15);
      expect(y).toBeGreaterThanOrEqual(room.top + 15);
      expect(y).toBeLessThanOrEqual(room.bottom - 15);
    }
  }

  test(label + " fits the four raised lines at default zoom", () => {
    frameChenPhoto(camera, "inscription", origin.y, room);
    for (const [index, row] of letters.entries()) {
      expect(row.isEmpty()).toBe(false);
      const points = projected(corners(row));
      clearOfControls(points);
      const ys = points.map((point) => point.y);
      expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(index === 1 ? 10 : 26);
    }
  });

  test(label + " frames the entire sculpture and circular flowerbed", () => {
    frameChenPhoto(camera, "statue", origin.y, room);
    expect(sculpture.length).toBeGreaterThan(0);
    for (const part of sculpture) clearOfControls(projected(corners(part)));
    const rim = Array.from({ length: 72 }, (_, index) => {
      const angle = (index * Math.PI) / 36;
      return new Vector3(4.9 * Math.sin(angle), 0.12, 4.9 * Math.cos(angle));
    });
    clearOfControls(projected(rim));
  });
}
