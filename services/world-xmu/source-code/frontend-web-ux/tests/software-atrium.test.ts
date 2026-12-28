import { expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { splitCampus } from "../../development-automation/split-campus";
import { roofMap } from "../src/pages/home/blender-buildings";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { unpackSiming } from "../src/pages/home/siming-transfer";
import {
  finishSoftwareAtrium,
  softwareAtriumRadius,
  softwareAtriumRise,
  softwareAtriumTowers,
} from "../src/pages/home/software-atrium";
import { softwarePark } from "../src/pages/home/software-park";

const asset = fileURLToPath(new URL("../public/assets/siming.glb", import.meta.url));
const matrix = new T.Matrix4();
const color = new T.Color();

function instances(mesh: T.InstancedMesh) {
  const rows = [];
  for (let index = 0; index < mesh.count; index++) {
    mesh.getMatrixAt(index, matrix);
    mesh.getColorAt(index, color);
    rows.push({ pose: matrix.toArray(), color: color.getHexString() });
  }
  return rows;
}

function atTower(pose: number[], x: number, z: number) {
  return Math.hypot(pose[12]! - x, pose[14]! - z) < 0.025;
}

function verify(scene: T.Group) {
  const disks = scene.getObjectByName("disk_4_1_") as T.InstancedMesh;
  const before = instances(disks);
  const beyondTowers = (rows: ReturnType<typeof instances>) =>
    rows.filter(({ pose }) => !softwareAtriumTowers.some(({ x, z }) => atTower(pose, x, z)));
  const glass = finishSoftwareAtrium(disks)!;
  expect(glass.name).toBe("software-atrium-glass");
  expect(glass.geometry).toBe(disks.geometry);
  expect(glass.count).toBe(2);
  expect(glass.material.color.g).toBeGreaterThan(glass.material.color.b);
  expect(glass.material.userData.surface).toBeUndefined();
  expect(disks.count).toBe(before.length - glass.count);
  const remaining = instances(disks);
  expect(beyondTowers(remaining)).toEqual(beyondTowers(before));
  expect(remaining.filter(({ color }) => color === "427062")).toHaveLength(19);

  const roof = roofMap();
  roof.index(disks);
  roof.index(glass);
  scene.add(glass);
  scene.updateMatrixWorld(true);
  for (const [index, { x, z, levels }] of softwareAtriumTowers.entries()) {
    const stock = before.filter(({ pose }) => atTower(pose, x, z));
    const current = remaining.filter(({ pose }) => atTower(pose, x, z));
    const shaft = stock.find(({ pose }) => Math.abs(pose[0]! - softwareAtriumRadius) < 0.01)!;
    glass.getMatrixAt(index, matrix);
    expect(matrix.toArray()).toEqual(shaft.pose);
    expect(stock.length - 1).toBe(current.length);
    expect(current[0]).toEqual(stock[1]);
    expect(current.at(-1)).toEqual(stock.at(-1));
    const { point } = new T.Raycaster(
      new T.Vector3(x + (index ? -15 : 15), terrainHeight(x, z) + 5, z + 17),
      new T.Vector3(index ? 15 : -15, 0, -17).normalize(),
    ).intersectObject(glass, false)[0]!;
    expect(Math.hypot(point.x - x, point.z - z)).toBeCloseTo(softwareAtriumRadius, 1);
    expect(roof.surfaces.height(x, z)).toBeGreaterThan(terrainHeight(x, z) + levels * 3);
  }

  let painted = 0;
  let frames = 0;
  for (const name of ["block_4_1_", "block_5_1_"]) {
    const mesh = scene.getObjectByName(name) as T.InstancedMesh;
    const before = mesh.instanceMatrix.array.slice();
    expect(finishSoftwareAtrium(mesh)).toBeUndefined();
    expect(mesh.instanceMatrix.array).toEqual(before);
    const after = instances(mesh);
    painted += after.filter(({ color }) => color === "f3f1e9").length;
    frames += after.filter(({ color }) => color === "334f49").length;
  }
  expect(painted).toBe(203);
  expect(frames).toBe(40);
  return remaining;
}

test("source and split district preserve two green glazed shafts and their original roof levels", async () => {
  const loader = new GLTFLoader();
  const { scene: full } = await loader.parseAsync(await Bun.file(asset).arrayBuffer(), "");
  gradeBuildings(full);
  const expected = verify(full);

  const { gate, district } = await splitCampus(asset);
  const { scene: entrance } = await loader.parseAsync(unpackSiming(gate), "");
  expect(entrance.getObjectByName("disk_4_1_")).toBeUndefined();
  const { scene: rest } = await loader.parseAsync(unpackSiming(district), "");
  gradeBuildings(rest, true);
  expect(verify(rest)).toEqual(expected);
});

test("atrium centres stay solid and the west gate retains its walkable throat", () => {
  for (const high of [false, true]) {
    const game = new Game();
    const campus = new Campus(new T.Scene(), game, high);
    campus.sign = () => {};
    softwarePark(campus);
    for (const { x, z, levels } of softwareAtriumTowers) {
      expect(game.solid(x, z, 0.34)).toBe(true);
      expect(game.obstacles.find((part) => part.x === x && part.z === z)).toMatchObject({
        w: 10.62,
        d: 10.62,
        height: levels * softwareAtriumRise + 0.32,
      });
    }
    for (const x of [980, 987.9, 997, 1009.39]) {
      const z = 477.9 + 0.11 * (x - 987.9);
      expect(game.solid(x, z, 0.34)).toBe(false);
    }
  }
});
