import { expect, test } from "bun:test";
import { InstancedMesh, Matrix4, Scene, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { buildings } from "../src/pages/home/architecture";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { distance, Game, type Point } from "../src/pages/home/game";
import { edgeDistance } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";
import { walkClear } from "../src/pages/home/walking-route";

const eastRoad = { x: -1051.53, z: -353.4, yaw: -7.8781074 };
const rearApproach = { x: -1093.02, z: -351.41, yaw: -11.7631074 };
const rearDoor = { x: -1087.47, z: -355.31, yaw: rearApproach.yaw };
const masonry = [
  {
    x: -1061.67505,
    z: -356.54999,
    yaw: 1.146732,
    width: 22.602,
    depth: 1.68,
    archived: { x: -1063.83, z: -353.02, yaw: -7.8931074 },
    recoveryRadius: 2.01,
  },
  {
    x: -1084.81799,
    z: -354.39899,
    yaw: -0.451841,
    width: 3.44,
    depth: 0.954,
    archived: { x: -1086.22, z: -354.73, yaw: rearApproach.yaw },
    recoveryRadius: 1.01,
  },
  {
    x: -1097.47498,
    z: -360.54199,
    yaw: -0.451841,
    width: 3.44,
    depth: 0.954,
    archived: { x: -1096.85, z: -360.66, yaw: -12.7756074 },
    recoveryRadius: 1.51,
  },
];

function district(high: boolean) {
  const game = new Game();
  buildings(new Campus(new Scene(), game, high));
  return game;
}

function place(game: Game, point: Point, yaw: number) {
  expect(game.walkTo(point, yaw)).toBe(true);
  expect(distance(game.player, point)).toBeLessThan(0.001);
}

function travel(game: Game, frames: number, sprint = false, forward = 1) {
  const treadHeights = new Set<number>();
  for (let i = 0; i < frames; i++) {
    const before = game.height;
    game.tick(1 / 60, 0, forward, sprint, false);
    expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
    expect(Math.abs(game.height - before)).toBeLessThan(0.245);
    const tread = game.footSupport?.y;
    if (tread !== undefined) treadHeights.add(tread);
  }
  return treadHeights;
}

function collider(game: Game, centre: Point) {
  const solids = game.obstacles.filter(
    (part) => part.newFootprint && distance(part, centre) < 0.003,
  );
  expect(solids).toHaveLength(1);
  expect(solids[0]?.outline).toHaveLength(4);
  return solids[0]!;
}

test("the chemistry hall stone contacts match the oriented graded Siming meshes", async () => {
  const scenePreview = new Scene();
  scenePreview.userData.localSurvey = true;
  const game = new Game();
  const campus = new Campus(scenePreview, game);
  const preview = new Map<Point, { bottom: number; top: number; width: number; depth: number }>();
  campus.add = (shape, u, y, v, width, height, depth) => {
    if (shape !== campus.block) return;
    const point = campus.project(u, v);
    const centre = masonry.find((part) => distance(part, point) < 0.003);
    if (!centre) return;
    expect(preview.has(centre)).toBe(false);
    const centerY = (campus.base ?? terrainHeight(point.x, point.z)) + y;
    preview.set(centre, { bottom: centerY - height / 2, top: centerY + height / 2, width, depth });
  };
  buildings(campus);
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  scene.updateMatrixWorld();
  const matrix = new Matrix4();
  const position = new Vector3();
  for (const centre of masonry) {
    const obstacle = collider(game, centre);
    const box = preview.get(centre)!;
    expect(box).toBeDefined();
    expect(box.width).toBeCloseTo(centre.width, 3);
    expect(box.depth).toBeCloseTo(centre.depth, 3);
    let matching = 0;
    scene.traverse((mesh) => {
      if (!(mesh instanceof InstancedMesh)) return;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix).premultiply(mesh.matrixWorld);
        position.setFromMatrixPosition(matrix);
        if (distance(position, centre) >= 0.003) continue;
        matching++;
        mesh.geometry.computeBoundingBox();
        const { min, max } = mesh.geometry.boundingBox!;
        const bottom = new Vector3(0, min.y, 0).applyMatrix4(matrix).y;
        expect(Math.abs(box.bottom - bottom)).toBeLessThan(0.003);
        expect(Math.abs(box.top - obstacle.wallTop!)).toBeLessThan(0.003);
        for (const x of [min.x, max.x]) {
          for (const z of [min.z, max.z]) {
            const corner = new Vector3(x, max.y, z).applyMatrix4(matrix);
            expect(
              obstacle.outline!.some(([u, v]) => Math.hypot(u - corner.x, v - corner.z) < 0.003),
            ).toBe(true);
            expect(Math.abs(obstacle.wallTop! - corner.y)).toBeLessThan(0.003);
          }
        }
      }
    });
    expect(matching).toBe(1);
  }
});

test.each(["mobile", "high"])(
  "walk, sprint, graze and recover beside the chemistry hall · %s",
  (tier) => {
    const game = district(tier === "high");
    for (const part of masonry) {
      const { x, z, yaw, width, depth, archived, recoveryRadius } = part;
      const obstacle = collider(game, part);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const project = (u: number, v: number) => ({ x: x + u * c + v * s, z: z - u * s + v * c });
      const start = project(0, depth / 2 + 2.2);
      expect(walkClear(game, start, archived, true)).toBe(false);
      for (const sprint of [false, true]) {
        place(game, start, -yaw);
        travel(game, sprint ? 72 : 150, sprint);
        const gap = edgeDistance(obstacle.outline!, game.player.x, game.player.z);
        expect(gap).toBeGreaterThanOrEqual(0.34);
        expect(gap).toBeLessThan(0.38);
        travel(game, 71, false, -1);
        expect(distance(game.player, part)).toBeGreaterThan(distance(start, part));
      }
      for (const side of [-1, 1]) {
        const graze = project(-side * width * 0.24, depth / 2 + 0.53);
        place(game, graze, Math.atan2(c * side - s * 0.19, s * side + c * 0.19));
        travel(game, width > 5 ? 102 : 41);
        const along = (game.player.x - graze.x) * c - (game.player.z - graze.z) * s;
        expect(side * along).toBeGreaterThan(width > 5 ? 6 : 2);
      }
      expect(game.solid(archived.x, archived.z, 0.34)).toBe(true);
      game.restore({ ...game.snapshot(), player: archived, view: archived.yaw, visited: [0, 1] });
      const recovered = distance(game.player, archived);
      expect(recovered).toBeGreaterThan(0);
      expect(recovered).toBeLessThan(recoveryRadius);
      expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
      expect([...game.visited]).toEqual([0, 1]);
      expect(game.view).toBe(archived.yaw);
    }
    place(game, eastRoad, eastRoad.yaw);
    travel(game, 108, true);
    expect(game.player.x).toBeGreaterThan(-1063);
    travel(game, 71, false, -1);
    expect(game.player.x).toBeGreaterThan(-1058);
  },
);

test("oblique sprint stops at the east stone radius across frame times", () => {
  const game = district(false);
  const stone = collider(game, masonry[0]!);
  const yaw = eastRoad.yaw;
  // The browser first walked here, retreated, then sprinted in the same direction.
  const walked = { x: -1062.4681685, z: -351.9158395 };
  const steps = [1 / 120, 1 / 60, 1 / 48, 1 / 30, 1 / 24, 1 / 15, 0.12].map((dt) => [dt]);
  // Input splitting also forwards the short remainder after each capped tick.
  steps.push([1 / 60, 0.0004, 0.0147, 1 / 60, 0.0011]);
  for (const times of steps) {
    for (const retreat of [4, 4.24, 4.48]) {
      place(
        game,
        {
          x: walked.x - retreat * Math.sin(yaw),
          z: walked.z + retreat * Math.cos(yaw),
        },
        yaw,
      );
      let elapsed = 0;
      for (let i = 0; elapsed < 1; i++) {
        const dt = times[i % times.length]!;
        game.tick(dt, 0, 1, true, false);
        expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
        elapsed += dt;
      }
      const gap = edgeDistance(stone.outline!, game.player.x, game.player.z);
      expect(gap, `steps ${times.join(", ")}, retreat ${retreat}`).toBeLessThan(0.342);
      expect(gap).toBeGreaterThanOrEqual(0.34);
    }
  }
});

test.each(["mobile", "high"])(
  "the chemistry hall rear stairs remain traversable both ways · %s",
  (tier) => {
    const game = district(tier === "high");
    const rearAxis = { x: -1089.725, z: -352.353, yaw: 0.45184071 };
    for (const start of [rearAxis, rearApproach]) {
      place(game, start, start.yaw);
      const ascent = travel(game, 180);
      expect(ascent.size).toBeGreaterThanOrEqual(3);
      expect(game.height).toBeCloseTo(7.87259, 4);
      expect(distance(game.player, rearDoor)).toBeLessThan(1);
      const descent = travel(game, 72, false, -1);
      expect(descent.size).toBeGreaterThanOrEqual(3);
      expect(game.footSupport).toBeUndefined();
      expect(game.height).toBeCloseTo(terrainHeight(game.player.x, game.player.z), 4);
    }
    game.restore({ ...game.snapshot(), player: rearDoor, view: rearDoor.yaw });
    expect(game.player).toEqual(rearDoor);
    expect(game.height).toBeCloseTo(7.87259, 4);
  },
);
