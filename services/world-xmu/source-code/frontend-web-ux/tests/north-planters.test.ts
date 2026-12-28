import { expect, test } from "bun:test";
import { Box3, CanvasTexture, InstancedMesh, Matrix4, Scene, Vector3, type Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fileURLToPath } from "node:url";
import { splitCampus } from "../../development-automation/split-campus";
import { roofMap } from "../src/pages/home/blender-buildings";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { masterStaff, staffPlan, type Block } from "../src/pages/home/east-plan";
import { Game, type Point } from "../src/pages/home/game";
import { overlapsNorthStaffPorch } from "../src/pages/home/north-planters";
import { canopy, flowers } from "../src/pages/home/plants";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { unpackSiming } from "../src/pages/home/siming-transfer";

const file = fileURLToPath(new URL("../public/assets/siming.glb", import.meta.url));
const dt = 1 / 60;
const near = (a: number, b: number) => Math.abs(a - b) <= 0.01;
const heading = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);

function outside([x, z, yaw, , d]: Block, u: number, v: number) {
  return {
    x: x + Math.cos(yaw) * u + Math.sin(yaw) * (d / 2 + v),
    z: z - Math.sin(yaw) * u + Math.cos(yaw) * (d / 2 + v),
  };
}

function local(home: Block, p: Point) {
  const { x, z } = outside(home, 0, 0);
  const dx = p.x - x;
  const dz = p.z - z;
  const yaw = home[2];
  return { u: dx * Math.cos(yaw) - dz * Math.sin(yaw), v: dx * Math.sin(yaw) + dz * Math.cos(yaw) };
}

function district(high: boolean) {
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  const game = new Game();
  const scene = new Scene();
  try {
    for (const _ of worldSections(scene, game, high, new CanvasTexture(canvas))) {
      // Use the runtime planting, closed doors and tread surfaces.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { game, scene };
}

function plantBounds(scene: Scene, home: Block) {
  const nearGround: Box3[] = [];
  const face = outside(home, 0, 0);
  const transform = new Matrix4().makeRotationY(-home[2]);
  transform.multiply(new Matrix4().makeTranslation(-face.x, 0, -face.z));
  const matrix = new Matrix4();
  const centre = new Vector3();
  scene.traverse((child) => {
    if (!(child instanceof InstancedMesh)) return;
    if (child.geometry !== canopy && child.geometry !== flowers) return;
    if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
    for (let i = 0; i < child.count; i++) {
      child.getMatrixAt(i, matrix);
      centre.setFromMatrixPosition(matrix);
      const { x, y, z } = centre;
      if (Math.abs(x - face.x) > 16 || Math.abs(z - face.z) > 16) continue;
      if (y - terrainHeight(x, z) > 1.6) continue;
      nearGround.push(
        child.geometry.boundingBox!.clone().applyMatrix4(matrix.premultiply(transform)),
      );
    }
  });
  return nearGround;
}

function climb(game: Game, home: Block) {
  const pavement = outside(home, 0, 7.2);
  const landing = outside(home, 0, 1.92);
  for (const side of [-1, 0, 1]) {
    const start = outside(home, side * 3.1, 7.2);
    expect(game.walkTo(start, heading(start, landing))).toBe(true);
    expect(game.player).toMatchObject(start);
    const relocations = game.relocations;
    for (let i = 0; i < 230 && local(home, game.player).v > 1.95; i++)
      game.tick(dt, 0, 1, false, false);
    const first = local(home, game.player);
    expect(first.v).toBeLessThanOrEqual(1.95);
    expect(Math.abs(first.u)).toBeLessThan(0.25);
    game.view = -home[2];
    for (let i = 0; i < 30; i++) game.tick(dt, 0, 1, false, false);
    const contact = local(home, game.player);
    expect(contact.v).toBeGreaterThan(1.4);
    expect(contact.v).toBeLessThan(1.53);
    expect(game.footSupport?.floor).toBe(0);
    for (let i = 0; i < 30; i++) game.tick(dt, 0, 1, false, false);
    expect(local(home, game.player).v).toBeCloseTo(contact.v, 1);
    game.view = heading(game.player, pavement);
    for (let i = 0; i < 150 && local(home, game.player).v < 7.2; i++)
      game.tick(dt, 0, 1, false, false);
    expect(Math.hypot(game.player.x - pavement.x, game.player.z - pavement.z)).toBeLessThan(0.12);
    expect(game.relocations).toBe(relocations);
  }
  for (const side of [-1, 1]) {
    const pillar = outside(home, side * 2.49, 2.58);
    const bed = outside(home, side * 3.5, 4);
    const forecourt = outside(home, side * 1.8, 4);
    expect(game.solid(pillar.x, pillar.z, 0.34)).toBe(true);
    expect(game.solid(bed.x, bed.z, 0.34)).toBe(true);
    expect(game.solid(forecourt.x, forecourt.z, 0.34)).toBe(false);
  }
}

function oldPlanters(scene: Object3D, plan: Block[]) {
  const counts = plan.map(() => 0);
  const matrix = new Matrix4();
  const scale = new Vector3();
  scene.traverse((mesh) => {
    if (!(mesh instanceof InstancedMesh) || mesh.userData.kind !== "block") return;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      scale.setFromMatrixScale(matrix);
      if (!near(scale.z, 2.7) && !near(scale.z, 2.45)) continue;
      const x = matrix.elements[12]!;
      const z = matrix.elements[14]!;
      for (const [index, home] of plan.entries()) {
        const { u, v } = local(home, { x, z });
        if (!near(u, 0) || !near(v, 4)) continue;
        const width = home[3];
        if (near(scale.x, width - 4) || near(scale.x, width - 4.25)) counts[index]!++;
      }
    }
  });
  return counts;
}

test("the rear planting of tower 3 crosses the separate entrance of tower 2", () => {
  const third = staffPlan[2]!;
  const backBed = outside(third, -third[3] * 0.238, -third[4] - 10.45);
  const otherBed = outside(third, third[3] * 0.238, -third[4] - 10.45);
  expect(backBed.x).toBeCloseTo(826.263, 2);
  expect(backBed.z).toBeCloseTo(-345.817, 2);
  expect(overlapsNorthStaffPorch(backBed, third[2], 9.6, 1.62)).toBe(true);
  expect(overlapsNorthStaffPorch(otherBed, third[2], 9.6, 1.62)).toBe(false);
  const fifth = staffPlan[4]!;
  const besideFourth = outside(fifth, fifth[3] * 0.238, -fifth[4] - 10.45);
  expect(overlapsNorthStaffPorch(besideFourth, fifth[2], 9.6, 1.62)).toBe(false);
});

for (const high of [false, true]) {
  test(`three open planting gaps work in the cold district · high=${high}`, () => {
    const { game, scene } = district(high);
    for (const home of staffPlan.slice(0, 3)) {
      const plants = plantBounds(scene, home);
      const withinApproach = plants.filter(({ min, max }) => min.z < 5.5 && max.z > 3.1);
      expect(withinApproach.some(({ min }) => min.x > 2)).toBe(true);
      expect(withinApproach.some(({ max }) => max.x < -2)).toBe(true);
      expect(withinApproach.some(({ min, max }) => min.x < 1.8 && max.x > -1.8)).toBe(false);
      climb(game, home);
    }
  });
}

test("old continuous beds stay out of the graded source GLB and streamed district", async () => {
  const loader = new GLTFLoader();
  const { scene: source } = await loader.parseAsync(await Bun.file(file).arrayBuffer(), "");
  expect(oldPlanters(source, masterStaff)).toEqual([2, 2, 2, 2, 2, 2]);
  gradeBuildings(source);
  expect(oldPlanters(source, staffPlan)).toEqual([0, 0, 0, 0, 0, 0]);
  expect(oldPlanters(source, masterStaff)).toEqual([0, 0, 0, 0, 0, 0]);

  const layers = await splitCampus(file);
  const roofs = roofMap();
  for (const layer of [layers.gate, layers.district]) {
    const { scene } = await loader.parseAsync(unpackSiming(layer), "");
    gradeBuildings(scene, true);
    expect(oldPlanters(scene, staffPlan)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(oldPlanters(scene, masterStaff)).toEqual([0, 0, 0, 0, 0, 0]);
    scene.traverse((mesh) => {
      if (mesh instanceof InstancedMesh) roofs.index(mesh);
    });
  }
  const { game } = district(true);
  game.roofHeight = roofs.height;
  game.roofSurface = roofs.surfaces.height;
  for (const home of staffPlan.slice(0, 3)) climb(game, home);
}, 20000);
