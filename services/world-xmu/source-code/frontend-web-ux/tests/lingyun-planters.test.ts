import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { buildings } from "../src/pages/home/architecture";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { Game, distance, type Point } from "../src/pages/home/game";
import { map } from "../src/pages/home/geography";
import { bayWidth, frontagePlan, publicPorch } from "../src/pages/home/porch-plan";
import { terrainHeight } from "../src/pages/home/relief";
import { walkClear } from "../src/pages/home/walking-route";

const reviewed = [
  {
    id: 164548742,
    face: 4,
    bay: 3,
    centre: { x: -918.149272, z: -782.819866 },
    archived: { x: -918.98, z: -783.69, yaw: -6.14147 },
  },
  { id: 164548750, face: 0, bay: 0, centre: { x: -856.82926, z: -874.518546 } },
];
const tiers = ["mobile", "high"];

function district(high: boolean) {
  const campus = new Campus(new T.Scene(), new Game(), high);
  buildings(campus);
  return campus;
}

function planter(c: Campus, lot: (typeof reviewed)[number]) {
  const [, , outline] = map.buildings.find(([id]) => id === lot.id)!;
  const face = frontagePlan(outline, bayWidth(lot.id), lot.id)[lot.face]!;
  const { x, z, width, bays, yaw } = face;
  const bayAt = (i: number) => ((i + 0.5) * width) / bays - width / 2;
  const depthAt = (point: Point) => (point.x - x) * Math.sin(yaw) + (point.z - z) * Math.cos(yaw);
  c.place(x, z, yaw);
  return { yaw, bayAt, depthAt, door: publicPorch(lot.id, face)! };
}

function walk(game: Game, forward: number, frames: number) {
  for (let i = 0; i < frames; i++) game.tick(1 / 60, 0, forward, false, false);
}

test("the Lingyun planter collisions and P349 stair heights match the drawn geometry", async () => {
  const c = district(true);
  const { game } = c;
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  scene.updateMatrixWorld();
  for (const { centre } of reviewed) {
    const obstacle = game.obstacles.find((b) => b.newFootprint && distance(b, centre) < 0.005)!;
    expect(obstacle?.outline).toHaveLength(4);
    const matrix = new T.Matrix4();
    const position = new T.Vector3();
    const rims: { matrix: T.Matrix4; bounds: T.Box3 }[] = [];
    scene.traverse((node) => {
      if (!(node instanceof T.InstancedMesh)) return;
      for (let i = 0; i < node.count; i++) {
        node.getMatrixAt(i, matrix);
        matrix.premultiply(node.matrixWorld);
        position.setFromMatrixPosition(matrix);
        if (distance(position, centre) >= 0.005) continue;
        node.geometry.computeBoundingBox();
        rims.push({ matrix: matrix.clone(), bounds: node.geometry.boundingBox! });
      }
    });
    expect(rims).toHaveLength(1);
    const rim = rims[0]!;
    const top = rim.bounds.clone().applyMatrix4(rim.matrix).max.y;
    expect(Math.abs(obstacle.wallTop! - top)).toBeLessThan(0.003);
    const actual = obstacle.outline!.map(([x, z]) => ({ x, z }));
    for (const u of [rim.bounds.min.x, rim.bounds.max.x]) {
      for (const v of [rim.bounds.min.z, rim.bounds.max.z]) {
        const corner = new T.Vector3(u, rim.bounds.max.y, v).applyMatrix4(rim.matrix);
        expect(actual.some((point) => distance(point, corner) < 0.003)).toBe(true);
      }
    }
  }
  checkRaisedPorch(c, scene);
});

function checkRaisedPorch(c: Campus, scene: T.Group) {
  const { game } = c;
  const { yaw, bayAt, depthAt, door } = planter(c, reviewed[1]!);
  const pieces: T.Mesh[] = [];
  const material = new T.MeshBasicMaterial();
  const landing = new T.Box3(new T.Vector3(-860, 22, -877), new T.Vector3(-848, 24.01, -868));
  const matrix = new T.Matrix4();
  const bounds = new T.Box3();
  function add(geometry: T.BufferGeometry, world: T.Matrix4) {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!bounds.copy(geometry.boundingBox!).applyMatrix4(world).intersectsBox(landing)) return;
    const mesh = new T.Mesh(geometry, material);
    mesh.matrixWorld.copy(world);
    pieces.push(mesh);
  }
  scene.traverse((node) => {
    if (!(node instanceof T.InstancedMesh)) return;
    for (let i = 0; i < node.count; i++) {
      node.getMatrixAt(i, matrix);
      add(node.geometry, matrix.premultiply(node.matrixWorld));
    }
  });
  const treadPaint = new T.Color("#e1dcd1");
  for (const [geometry, entries] of c.bins)
    if (geometry.type === "BoxGeometry")
      for (const { matrix, color } of entries) if (!color.equals(treadPaint)) add(geometry, matrix);

  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  function visibleFloor({ x, z }: Point) {
    ray.ray.origin.set(x, 24.01, z);
    return Math.max(terrainHeight(x, z), ray.intersectObjects(pieces)[0]?.point.y ?? -Infinity);
  }
  const nearPlanter = c.project(bayAt(0), 1.55);
  expect(visibleFloor(nearPlanter)).toBeCloseTo(23.7215, 3);
  expect(game.teleport(c.project(bayAt(0), 2.8), -yaw)).toBe(true);
  walk(game, 1, 180);
  expect(depthAt(game.player)).toBeGreaterThan(2.029);
  expect(game.height).toBeCloseTo(visibleFloor(game.player), 3);

  expect(game.teleport(c.project(door, 4.5), -yaw)).toBe(true);
  for (const direction of [1, -1]) {
    for (let i = 0; i < 180; i++) {
      const before = game.height;
      walk(game, direction, 1);
      expect(Math.abs(game.height - before)).toBeLessThan(0.18);
      expect(Math.abs(game.height - visibleFloor(game.player))).toBeLessThan(0.005);
    }
    if (direction === 1) expect(game.height).toBeCloseTo(24.001, 3);
  }
  expect(depthAt(game.player)).toBeGreaterThan(4.5);
}

test.each(tiers)(
  "Lingyun planters stop forward walking and routing while both doorways stay clear · %s",
  (tier) => {
    const c = district(tier === "high");
    const { game } = c;
    for (const lot of reviewed) {
      const { yaw, bayAt, depthAt, door } = planter(c, lot);
      const u = bayAt(lot.bay);
      const raised = lot.id === 164548750;
      const start = c.project(u, 2.8);
      const inside = c.project(u, 1.04);
      expect(walkClear(game, start, c.project(u, raised ? 2.3 : 2), true)).toBe(true);
      expect(walkClear(game, start, inside, true)).toBe(false);
      expect(game.teleport(start, -yaw)).toBe(true);
      walk(game, 1, 180);
      // P349's raised apron reaches past the planter rim and stops ground-level walkers first.
      const limit = (raised ? 1.69 : 1.197) + 0.34;
      expect(depthAt(game.player)).toBeGreaterThan(limit - 0.001);
      expect(depthAt(game.player)).toBeLessThan(limit + 0.06);
      walk(game, -1, 80);
      expect(depthAt(game.player)).toBeGreaterThan(2.8);
      if (raised) {
        expect(game.teleport(c.project(u, 1.665), -yaw)).toBe(true);
        expect(depthAt(game.player)).toBeCloseTo(1.665, 3);
        walk(game, 1, 120);
        expect(depthAt(game.player)).toBeGreaterThan(1.536);
        expect(depthAt(game.player)).toBeLessThan(1.6);
      }

      const obstacle = game.obstacles.find(
        (b) => b.newFootprint && distance(b, lot.centre) < 0.005,
      )!;
      const clearance = obstacle.wallTop! - terrainHeight(inside.x, inside.z);
      expect(game.solid(inside.x, inside.z, 0.03, clearance - 0.01)).toBe(true);
      expect(game.solid(inside.x, inside.z, 0.03, clearance + 0.01)).toBe(false);

      const apron = c.project(door, 4.5);
      expect(walkClear(game, apron, c.project(door, 1.7), true)).toBe(true);
      expect(game.teleport(apron, -yaw)).toBe(true);
      const approachHeight = game.height;
      walk(game, 1, 180);
      if (raised) {
        expect(depthAt(game.player)).toBeGreaterThan(1.04);
        expect(depthAt(game.player)).toBeLessThan(1.055);
        expect(game.height).toBeCloseTo(24.001, 3);
      } else expect(depthAt(game.player)).toBeCloseTo(1.04, 2);
      expect(game.height - approachHeight).toBeGreaterThan(0.35);
      walk(game, -1, 180);
      expect(depthAt(game.player)).toBeGreaterThan(4.5);

      const adjacent = c.project(bayAt(2), 1.04);
      expect(game.solid(adjacent.x, adjacent.z, 0.34)).toBe(false);
    }
    expect(game.solid(-854.975078, -845.247914, 0.34)).toBe(false); // OSM 164548744
  },
);

test.each(tiers)(
  "old saves inside the Lingyun planters resume nearby with discoveries · %s",
  (tier) => {
    const c = district(tier === "high");
    const { game } = c;
    for (const lot of reviewed) {
      const { yaw } = planter(c, lot);
      const savedPlayers = [{ ...lot.centre, yaw: -yaw }];
      if (lot.archived) savedPlayers.push(lot.archived);
      for (const player of savedPlayers) {
        expect(game.solid(player.x, player.z, 0.34)).toBe(true);
        game.restore({ ...game.snapshot(), player, visited: [1, 3] });
        expect(distance(game.player, player)).toBeGreaterThan(0);
        expect(distance(game.player, player)).toBeLessThan(1.05);
        expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
        expect([...game.visited]).toEqual([1, 3]);
      }
    }
  },
);
