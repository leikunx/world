import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import outline from "../../../data/survey/inscriptions/Qunxian.json" with { type: "json" };
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { entrances } from "../src/pages/home/entrances";
import { Game } from "../src/pages/home/game";
import { edgeDistance, inside, type Outline } from "../src/pages/home/geography";
import { canopy, flowers } from "../src/pages/home/plants";
import {
  qunxianGate,
  qunxianLintelGeometry,
  replaceQunxianLintel,
  replaceQunxianPlanters,
} from "../src/pages/home/qunxian-gate";
import { qunxianPassage } from "../src/pages/home/qunxian-passage";
import { qunxianShrubs } from "../src/pages/home/qunxian-shrubs";

test("only the photographed gate's old top blocks and outer flowerpots are replaced", async () => {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  const top: number[] = [];
  const pots: number[] = [];
  scene.traverse((child) => {
    if (!(child instanceof T.InstancedMesh)) return;
    const lintels = replaceQunxianLintel(child);
    const planters = replaceQunxianPlanters(child);
    if (lintels) top.push(lintels);
    if (planters) pots.push(planters);
    if (lintels || planters) {
      expect(replaceQunxianLintel(child)).toBe(0);
      expect(replaceQunxianPlanters(child)).toBe(0);
    }
  });
  expect(top).toEqual([13, 13]);
  expect(pots).toEqual([24]);
});

test("the gate has a continuous shallow silhouette, a clear soffit and a photo-sized inscription", () => {
  const geometry = qunxianLintelGeometry();
  const lintel = new T.Mesh(geometry);
  const ray = new T.Raycaster();
  for (let i = 0; i <= 512; i++) {
    const x = -13.92 + (27.84 * i) / 512;
    const top = 8.52 + 1.21 * (x / 13.93) ** 2;
    ray.set(new T.Vector3(x, 12, 0.7), new T.Vector3(0, -1, 0));
    expect(ray.intersectObject(lintel)[0]?.point.y).toBeCloseTo(top, 3);
    ray.set(new T.Vector3(x, 0, 0.7), new T.Vector3(0, 1, 0));
    expect(ray.intersectObject(lintel)[0]?.point.y).toBeCloseTo(5.84, 5);
  }

  const campus = new Campus(new T.Scene(), new Game());
  entrances(campus);
  const sign = campus.scene.getObjectByName("Qunxian") as T.Mesh<T.PlaneGeometry>;
  expect(sign).toBeDefined();
  const letters = outline.rings.flat().map(([x]) => x!);
  const occupied = (Math.max(...letters) - Math.min(...letters)) / outline.size[0]!;
  const ratio = (sign.geometry.parameters.width * occupied) / 27.86;
  expect(ratio).toBeGreaterThan(0.185);
  expect(ratio).toBeLessThan(0.196);
  const replacement = [...campus.bins.entries()].filter(([, parts]) =>
    parts.some((p) => p.rooftop),
  );
  expect(
    replacement.some(([shape]) => shape.getIndex()?.count === geometry.getIndex()!.count),
  ).toBe(true);
});

test("shrubs preserve the planted side of the Qunxian path and the six anchored pots", () => {
  const c = new Campus(new T.Scene(), new Game());
  c.base = 0;
  c.place(qunxianGate.x, qunxianGate.z, qunxianGate.yaw);
  const route: Outline = qunxianPassage.map(({ x, z }) => [x, z]);
  qunxianShrubs(c, 1);
  qunxianShrubs(c, -1);
  const corners = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ];
  const cards = [canopy, flowers].flatMap((shape) => c.bins.get(shape) ?? []);
  const plantBounds: Outline[] = cards.map(({ matrix }) =>
    corners.map(([x, y]) => {
      const p = new T.Vector3(x, y, 0).applyMatrix4(matrix);
      return [p.x, p.z];
    }),
  );
  let clearance = Infinity;
  for (let i = 1; i < route.length; i++) {
    const [x, z] = route[i - 1]!;
    const [u, v] = route[i]!;
    for (let j = 0; j <= 64; j++) {
      const east = x + ((u - x) * j) / 64;
      const south = z + ((v - z) * j) / 64;
      for (const bounds of plantBounds) {
        const distance = inside(bounds, east, south) ? 0 : edgeDistance(bounds, east, south);
        clearance = Math.min(clearance, distance);
      }
    }
  }
  expect(clearance).toBeGreaterThan(0.3);
  const anchors = [1, -1].flatMap((side) =>
    [0, 1, 2].map((i) => c.project(side * (10.37 + 0.97 * i), 12.5 + 1.56 * i)),
  );
  expect(c.game.obstacles.map(({ x, z }) => ({ x, z }))).toEqual(anchors);
  expect(
    c.game.obstacles.every(({ height, newFootprint }) => height === 1.35 && newFootprint),
  ).toBe(true);
  expect(new Set(cards.map(({ matrix }) => matrix.elements[13]!.toFixed(3))).size).toBeGreaterThan(
    30,
  );
});
