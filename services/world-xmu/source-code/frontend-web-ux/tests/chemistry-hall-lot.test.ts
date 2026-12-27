import { expect, test } from "bun:test";
import { CanvasTexture, InstancedMesh, MeshLambertMaterial, Scene, type Group } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { openingAreas } from "../../development-automation/opening-areas";
import { splitCampus } from "../../development-automation/split-campus";
import { roofMap } from "../src/pages/home/blender-buildings";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { replaceChemistryHallLot } from "../src/pages/home/chemistry-hall-lot";
import { hallFrame, hallPoint } from "../src/pages/home/chemistry-plan";
import { chemistrySite } from "../src/pages/home/chemistry-site";
import { Game } from "../src/pages/home/game";
import { areaKey, readArea } from "../src/pages/home/opening-area";
import { openingPoint } from "../src/pages/home/opening-route";
import { canopy } from "../src/pages/home/plants";
import { terrainHeight } from "../src/pages/home/relief";
import { unpackSiming } from "../src/pages/home/siming-transfer";
import { buildVicinity, unpackRegion } from "../src/pages/home/vicinity";
import { partBytes } from "../src/shared/parts";

const input = new URL("../public/assets/siming.glb", import.meta.url);
const neighbors = [
  [-1110, -435], // 卢嘉锡楼
  [-1030, -446], // 化学楼
  [-1020.07, -332.55], // 同安二
  [-1108.85, -318.5], // 囊萤楼
] as const;
const oldHall = [-1078.281, -372.01] as const;

function remove(scene: Group) {
  let count = 0;
  scene.traverse((child) => {
    if (!(child instanceof InstancedMesh)) return;
    const before = child.count;
    const removed = replaceChemistryHallLot(child);
    expect(child.count).toBe(before - removed);
    count += removed;
  });
  return count;
}

function roofHeights(scene: Group) {
  const roofs = roofMap();
  scene.traverse((child) => {
    if (child instanceof InstancedMesh && child.count) roofs.index(child);
  });
  return {
    oldHall: roofs.surfaces.height(...oldHall),
    neighbors: neighbors.map(([x, z]) => roofs.surfaces.height(x, z)),
  };
}

test("the original asset drops only the old hall roof and matched parts", async () => {
  const { scene } = await new GLTFLoader().parseAsync(await Bun.file(input).arrayBuffer(), "");
  gradeBuildings(scene);
  const before = roofHeights(scene);
  expect(before.oldHall).toBeGreaterThan(15);
  for (const height of before.neighbors) expect(height).toBeGreaterThan(10);
  expect(remove(scene)).toBe(498);
  const after = roofHeights(scene);
  expect(after.oldHall).toBeUndefined();
  expect(after.neighbors).toEqual(before.neighbors);
}, 10000);

test("the gate and district transfers carry the same source row ranges", async () => {
  const layers = await splitCampus(decodeURIComponent(input.pathname));
  let removed = 0;
  for (const bytes of [layers.gate, layers.district]) {
    const { scene } = await new GLTFLoader().parseAsync(unpackSiming(bytes), "");
    gradeBuildings(scene, true);
    removed += remove(scene);
  }
  expect(removed).toBe(498);
}, 10000);

test("the saved-position area draws the authored annex and stair guards around the restored player", () => {
  const point = hallPoint(0, 7.1);
  const key = areaKey(point);
  const prefix = '{"key":"' + key + '"';
  const decoder = new TextDecoder();
  let transfer: Uint8Array<ArrayBuffer> | undefined;
  const index = openingAreas((_, frame) => {
    const start = new DataView(frame.buffer).getUint32(0, true);
    if (decoder.decode(frame.subarray(start, start + prefix.length)) !== prefix)
      return { bytes: 1, files: ["/other.part"] };
    const packed = new Uint8Array(Bun.zstdCompressSync(frame, { level: 9 }));
    transfer = packed;
    return {
      bytes: packed.byteLength,
      files: Array.from({ length: Math.ceil(packed.byteLength / partBytes) }, () => "/area.part"),
    };
  });
  expect(transfer).toBeDefined();
  expect(index[key]!.files).toHaveLength(2);

  const authored = new Campus(new Scene(), new Game());
  authored.sign = () => {};
  chemistrySite(authored);
  const authoredShapes = [...authored.bins].filter(([shape]) => shape.userData.openingArea);
  const { region } = unpackRegion(key, transfer!);
  expect(authoredShapes).toHaveLength(9);
  expect(region.customShapes).toHaveLength(authoredShapes.length);

  const game = new Game();
  const scene = new Scene();
  const roadMap = new CanvasTexture({} as HTMLCanvasElement);
  buildVicinity(
    scene,
    game,
    false,
    roadMap,
    new Map([[canopy, new MeshLambertMaterial()]]),
    key,
    transfer!.buffer,
  );
  const batches = scene.children.filter(
    (mesh): mesh is InstancedMesh => mesh instanceof InstancedMesh,
  );
  const rebuilt = new Set<InstancedMesh>();
  for (const [geometry, parts] of authoredShapes) {
    const positions = geometry.getAttribute("position").array;
    let instances = 0;
    for (const mesh of batches) {
      const vertices = mesh.geometry.getAttribute("position").array;
      if (vertices.length !== positions.length || !vertices.every((v, i) => v === positions[i]))
        continue;
      expect(mesh.geometry.index?.array).toEqual(geometry.index?.array);
      instances += mesh.count;
      rebuilt.add(mesh);
    }
    expect(instances).toBe(parts.length);
  }
  expect([...rebuilt].reduce((count, mesh) => count + mesh.count, 0)).toBe(29);

  for (const position of [hallPoint(0, 17), point, hallPoint(0, 1.2), hallPoint(24, 1.42)]) {
    const save = {
      ...game.snapshot(),
      player: { ...position, yaw: -hallFrame.yaw },
      visited: [17],
    };
    expect(openingPoint(save, false)).toEqual(save.player);
    game.loadedAt = readArea(index, position)!.covers;
    game.restore(save);
    expect(game.player).toEqual(save.player);
    expect(game.height).toBe(
      authored.game.walks?.sample(position.x, position.z, 0)?.y ??
        terrainHeight(position.x, position.z),
    );
    expect(game.snapshot().visited).toEqual(save.visited);
  }

  const disposals = new Map([...rebuilt].map(({ geometry }) => [geometry, 0]));
  for (const geometry of disposals.keys())
    geometry.addEventListener("dispose", () =>
      disposals.set(geometry, disposals.get(geometry)! + 1),
    );
  for (const mesh of rebuilt) mesh.dispose();
  expect([...disposals.values()]).toEqual(authoredShapes.map(() => 1));
}, 10000);
