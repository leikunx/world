import { expect, test } from "bun:test";
import { InstancedMesh, Raycaster, Vector3, type Group } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { splitCampus } from "../../development-automation/split-campus";
import { roofMap } from "../src/pages/home/blender-buildings";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { terrainHeight } from "../src/pages/home/relief";
import { unpackSiming } from "../src/pages/home/siming-transfer";
import { softwareArcade, softwareArcadePoint } from "../src/pages/home/software-arcade";
import { openSoftwareArcade } from "../src/pages/home/software-park-model";

const input = new URL("../public/assets/siming.glb", import.meta.url);
const base = terrainHeight(softwareArcade.x, softwareArcade.z);

function point(u: number, v: number, y: number) {
  const [x, z] = softwareArcadePoint(u, v);
  return new Vector3(x, base + y, z);
}

function distances(scene: Group, from: Vector3, to: Vector3) {
  const ray = new Raycaster(from, to.clone().sub(from).normalize(), 0, from.distanceTo(to));
  return ray.intersectObject(scene).map((hit) => hit.distance);
}

function indexedRoofs(scene: Group) {
  const roofs = roofMap();
  scene.traverse((child) => {
    if (child instanceof InstancedMesh && child.count) roofs.index(child);
  });
  return [point(0, 42, 0), point(-9, 37, 0), point(0, 0, 0), new Vector3(1098, 0, 404)].map(
    ({ x, z }) => [roofs.height(x, z), roofs.surfaces.height(x, z)],
  );
}

const changes = new Map<string, readonly number[]>([
  ["wall_4_1_", [57]],
  [
    "block_4_1_",
    [928, 929, 978, 979, 980, 981, 982, 983, 984, 985, 986, 987, 988, 989, 990, 991, 992, 1028],
  ],
]);

test("the original west wing opens only beneath the south arcade and west return", async () => {
  const { scene } = await new GLTFLoader().parseAsync(await Bun.file(input).arrayBuffer(), "");
  gradeBuildings(scene);
  scene.updateMatrixWorld(true);
  const open = [
    [point(0, 46, 1.65), point(0, 39.5, 1.65)],
    [point(0, 46, 0.5), point(0, 39.5, 0.5)],
    [point(-13, 37, 1.65), point(-7.3, 37, 1.65)],
    [point(-13, 37, 0.5), point(-7.3, 37, 0.5)],
  ] as const;
  const retained = [
    [point(0, 46, 5), point(0, 41, 5)],
    [point(-13, 30, 1.65), point(-9, 30, 1.65)],
    [point(13, 37, 1.65), point(9, 37, 1.65)],
  ] as const;
  for (const [from, to] of open) expect(distances(scene, from, to).length).toBeGreaterThan(0);
  const firstHits = retained.map(([from, to]) => distances(scene, from, to)[0]!);
  for (const hit of firstHits) expect(hit).toBeGreaterThan(0);
  const heights = indexedRoofs(scene);
  for (const [flight, surface] of heights) {
    expect(flight).toBeGreaterThan(base + 10);
    expect(surface).toBeGreaterThan(base + 10);
  }

  const updated: string[] = [];
  let otherChanges = 0;
  scene.traverse((mesh) => {
    if (!(mesh instanceof InstancedMesh)) return;
    const expected = changes.get(mesh.name);
    if (!expected) {
      otherChanges += openSoftwareArcade(mesh);
      return;
    }
    const count = mesh.count;
    const matrices = mesh.instanceMatrix.array.slice(0, count * 16);
    const colors = mesh.instanceColor!.array.slice(0, count * 3);
    expect(openSoftwareArcade(mesh)).toBe(expected.length);
    expect(mesh.boundingBox).toBeNull();
    expect(mesh.boundingSphere).toBeNull();
    const isWall = mesh.userData.kind === "wall";
    const added = isWall ? 3 : 4;
    expect(mesh.count).toBe(count + added);
    const changed: number[] = [];
    for (let index = 0; index < count; index++) {
      const offset = index * 16;
      if (
        matrices
          .subarray(offset, offset + 16)
          .some((value, i) => value !== mesh.instanceMatrix.array[offset + i])
      )
        changed.push(index);
    }
    expect(changed).toEqual([...expected]);
    expect(mesh.instanceColor!.array.slice(0, count * 3)).toEqual(colors);
    for (let i = 0; i < added; i++) {
      const source = expected[isWall ? 0 : Math.floor(i / 2)]! * 3;
      expect(mesh.instanceColor!.array.slice((count + i) * 3, (count + i + 1) * 3)).toEqual(
        colors.slice(source, source + 3),
      );
    }
    expect(openSoftwareArcade(mesh)).toBe(0);
    updated.push(mesh.name);
  });
  expect(updated).toHaveLength(changes.size);
  expect(otherChanges).toBe(0);

  for (const [from, to] of open) expect(distances(scene, from, to)).toHaveLength(0);
  for (const [i, [from, to]] of retained.entries())
    expect(distances(scene, from, to)[0]).toBeCloseTo(firstHits[i]!, 3);
  const backing = distances(scene, point(0, 46, 1.65), point(0, 38.9, 1.65));
  expect(backing[0]).toBeCloseTo(46 - 39.6 + 0.55, 3);
  const northBacking = distances(scene, point(-9.2, 37, 1.65), point(-9.2, 33, 1.65));
  expect(northBacking[0]).toBeCloseTo(37 - 34.3 + 0.55, 3);
  expect(indexedRoofs(scene)).toEqual(heights);
}, 10000);

test("the release transfer keeps both arcade batches in the district layer", async () => {
  const { gate, district } = await splitCampus(decodeURIComponent(input.pathname));
  const loader = new GLTFLoader();
  const gateScene = (await loader.parseAsync(unpackSiming(gate), "")).scene;
  for (const name of changes.keys()) expect(gateScene.getObjectByName(name)).toBeUndefined();

  const { scene } = await loader.parseAsync(unpackSiming(district), "");
  gradeBuildings(scene, true);
  for (const [name, rows] of changes) {
    const mesh = scene.getObjectByName(name);
    expect(mesh).toBeInstanceOf(InstancedMesh);
    expect(openSoftwareArcade(mesh as InstancedMesh)).toBe(rows.length);
  }
  const front = distances(scene, point(0, 46, 1.65), point(0, 39.5, 1.65));
  expect(front).toHaveLength(0);
}, 10000);
