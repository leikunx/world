import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { terrainHeight as masterHeight } from "../../blender/master-relief";
import { wallGround } from "../../development-automation/wall-ground";
import { alignHousing } from "../src/campus/housing";
import { sandboxWalls } from "../src/campus/walls";
import { buildings, nanputuo } from "../src/pages/home/architecture";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { map, span } from "../src/pages/home/geography";
import { panorama } from "../src/pages/home/panorama";
import { terrainHeight } from "../src/pages/home/relief";
import { templePagodaOutlines } from "../src/pages/home/temple-pagodas";

const pagodaLots = templePagodaOutlines.map(({ id, outline }) => {
  const [, height, footprint] = map.buildings.find(([key]) => key === id)!;
  return { id, outline, height, footprint, ...span(footprint) };
});

function assertPagodas(meshes: T.InstancedMesh[], heightAt: typeof terrainHeight) {
  const centres: T.Vector3[] = [];
  const matrix = new T.Matrix4();
  const plinths = meshes.filter((mesh) => mesh.geometry instanceof T.ExtrudeGeometry);
  for (const mesh of meshes) {
    if (!(mesh.geometry instanceof T.CylinderGeometry)) continue;
    if (
      mesh.geometry.parameters.radiusTop !== 0.48 ||
      mesh.geometry.parameters.radialSegments !== 8
    )
      continue;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      centres.push(new T.Vector3().setFromMatrixPosition(matrix));
    }
  }
  expect(centres.length).toBe(18);
  for (const { footprint, x, z } of pagodaLots) {
    const tiers = centres.filter((p) => Math.hypot(p.x - x, p.z - z) < 0.01);
    expect(tiers.length).toBe(9);
    const y = Math.max(heightAt(x, z), ...footprint.map(([u, v]) => heightAt(u, v)));
    expect(Math.max(...tiers.map((p) => p.y))).toBeCloseTo(y + 21.01, 3);
    const plinth = plinths.find((mesh) => {
      mesh.getMatrixAt(0, matrix);
      const p = new T.Vector3().setFromMatrixPosition(matrix);
      return Math.hypot(p.x - x, p.z - z) < 0.01;
    })!;
    expect(plinth?.count).toBe(1);
    plinth.getMatrixAt(0, matrix);
    plinth.geometry.computeBoundingBox();
    const bounds = plinth.geometry.boundingBox!.clone().applyMatrix4(matrix);
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
    for (const [i, a] of footprint.entries()) {
      const b = footprint[(i + 1) % footprint.length]!;
      const midX = (a[0] + b[0]) / 2;
      const midZ = (a[1] + b[1]) / 2;
      const samples = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.19);
      for (let j = 0; j <= samples; j++) {
        const ground = heightAt(
          a[0] + ((b[0] - a[0]) * j) / samples,
          a[1] + ((b[1] - a[1]) * j) / samples,
        );
        expect(bounds.min.y).toBeLessThan(ground - 0.034);
        expect(bounds.max.y).toBeGreaterThan(ground + 0.15);
      }
      // Probe just inside and outside every edge of the original collider.
      const dx = (midX - x) * 0.02;
      const dz = (midZ - z) * 0.02;
      ray.ray.origin.set(midX - dx, y + 1, midZ - dz);
      expect(ray.intersectObject(plinth, false)[0]?.point.y).toBeCloseTo(y + 0.48, 3);
      ray.ray.origin.set(midX + dx, y + 1, midZ + dz);
      expect(ray.intersectObject(plinth, false)).toHaveLength(0);
    }
  }
}

test("the walking scene draws one stone tower per map footprint and keeps the temple approach", () => {
  const game = new Game();
  const scene = new T.Scene();
  const campus = new Campus(scene, game);
  campus.sign = () => {};
  buildings(campus);
  campus.lot = "南普陀寺";
  nanputuo(campus);
  campus.lot = "";
  panorama(campus);
  // Inspect the actual instance transforms without creating browser materials.
  const material = new T.MeshBasicMaterial();
  const meshes = Array.from(campus.bins, ([geometry, poses]) => {
    const mesh = new T.InstancedMesh(geometry, material, poses.length);
    poses.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
    return mesh;
  });
  assertPagodas(meshes, terrainHeight);
  for (const { outline, footprint, height, x, z } of pagodaLots) {
    expect(new Set(outline.map((point) => point.join(",")))).toEqual(
      new Set(footprint.map((point) => point.join(","))),
    );
    expect(game.obstacles.filter((obstacle) => obstacle.outline === footprint)).toEqual([
      expect.objectContaining({ x, z, height }),
    ]);
    expect(game.solid(x, z, 0.34)).toBe(true);
  }
  for (const [x, z] of [
    [-855.98, -619.73],
    [-855.14, -639.7],
    [-837.88, -636.05],
    [-831.37, -662.06],
    [-853.74, -690.79],
    [-882.7, -681.66],
  ] as const) {
    expect(game.walkTo({ x, z }, 0)).toBe(true);
    expect(Math.hypot(game.player.x - x, game.player.z - z)).toBeLessThan(0.001);
  }
});

test("the color sandbox draws the same stone pair on its original ground", () => {
  const { homes } = sandboxWalls(new T.MeshLambertMaterial(), wallGround());
  assertPagodas(homes, masterHeight);
});

test("walk and sandbox omit the old east shell while the source GLB retains it", async () => {
  const glb = new URL("../public/assets/siming.glb", import.meta.url);
  const { scene } = await new GLTFLoader().parseAsync(await Bun.file(glb).arrayBuffer(), "");
  const eastShell = (model: T.Group) => {
    let shell: T.InstancedMesh | undefined;
    model.traverse((node) => {
      if (node instanceof T.InstancedMesh && node.userData.kind === "OSM 1520559235") shell = node;
    });
    return shell!.count;
  };
  expect(eastShell(scene)).toBe(1);
  const sandbox = scene.clone();
  alignHousing(sandbox);
  expect(eastShell(sandbox)).toBe(0);
  gradeBuildings(scene);
  expect(eastShell(scene)).toBe(0);
});
