import { expect, test } from "bun:test";
import { Mesh, Raycaster, Scene, Vector3 } from "three";
import { arcPoint, artsSteps, artsWalk, gateFrame, westRuns } from "../src/pages/home/arts-plan";
import { garden, sides } from "../src/pages/home/arts/arc-stone";
import { cheeks } from "../src/pages/home/arts/cheeks";
import { base, plaza, Site } from "../src/pages/home/arts/frame";
import { Campus } from "../src/pages/home/campus";
import { Game, type Point } from "../src/pages/home/game";

const campus = new Campus(new Scene(), new Game(), true);
const site = new Site(campus);
cheeks(site);
const meshes = [...campus.bins].flatMap(([geometry, pieces]) =>
  pieces.map((part) => {
    const mesh = new Mesh(geometry);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(part.matrix);
    mesh.updateMatrixWorld(true);
    return mesh;
  }),
);
const stone = meshes.filter((mesh) => mesh.geometry.name.startsWith("西院梯墙"));
const rail = meshes.filter((mesh) => mesh.geometry.name.startsWith("西院护栏"));

function key(values: number[]) {
  return values.map((v) => Math.round(v * 1e5)).join(",");
}

function altitudeAt(point: Point, targets = stone) {
  const ray = new Raycaster(new Vector3(point.x, base + 12, point.z), new Vector3(0, -1, 0));
  return ray.intersectObjects(targets, false)[0]?.point.y;
}

function midpoint(a: Point, b: Point) {
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
}

test("413-补1、补2、补6 • 梯墙与齐平压顶共享封闭边界", () => {
  expect(stone).toHaveLength(2);
  const occurrences = new Map<string, { count: number; orientation: number }>();
  const faces = new Set<string>();
  for (const { geometry } of stone) {
    const positions = geometry.getAttribute("position");
    const corners = Array.from({ length: positions.count }, (_, i) =>
      key([positions.getX(i), positions.getY(i), positions.getZ(i)]),
    );
    const triangles = geometry.index!;
    for (let i = 0; i < triangles.count; i += 3) {
      const face = [0, 1, 2].map((j) => corners[triangles.getX(i + j)]!);
      expect(new Set(face).size).toBe(3);
      const id = face.slice().sort().join("/");
      expect(faces.has(id)).toBe(false);
      faces.add(id);
      for (let j = 0; j < 3; j++) {
        const a = face[j]!,
          b = face[(j + 1) % 3]!;
        const edge = [a, b].sort().join("/");
        const use = occurrences.get(edge) ?? { count: 0, orientation: 0 };
        use.count++;
        use.orientation += a < b ? 1 : -1;
        occurrences.set(edge, use);
      }
    }
  }
  expect([...occurrences.values()].every((use) => use.count === 2 && !use.orientation)).toBe(true);
  const plan = (mesh: Mesh) => {
    const p = mesh.geometry.getAttribute("position");
    return new Set(Array.from({ length: p.count }, (_, i) => key([p.getX(i), p.getZ(i)])));
  };
  expect(plan(stone[0]!)).toEqual(plan(stone[1]!));
});

test("413-补1、补6 • 阶脚压顶端面闭合并对齐墙身", () => {
  const [start, next] = sides[0]!;
  const forward = new Vector3(next!.x - start!.x, 0, next!.z - start!.z).normalize();
  const side = new Vector3(-forward.z, 0, forward.x);
  for (const offset of [-0.18, 0, 0.18]) {
    for (const [height, mesh] of [
      [0.25, "西院梯墙石身"],
      [0.55, "西院梯墙压顶"],
    ] as const) {
      const origin = new Vector3(start!.x, base + height, start!.z)
        .addScaledVector(side, offset)
        .addScaledVector(forward, -0.1);
      const hit = new Raycaster(origin, forward, 0, 0.11).intersectObjects<Mesh>(stone, false)[0];
      expect(hit?.object.geometry.name).toBe(mesh);
      expect(hit?.distance).toBeCloseTo(0.1, 5);
    }
  }
  // Avoid classifying a ray exactly on the open boundary of a Float32
  // triangle. Check the top just inside and just outside the end face.
  const inward = altitudeAt({ x: start!.x + forward.x * 0.002, z: start!.z + forward.z * 0.002 });
  expect(inward!).toBeGreaterThan(base + 0.606);
  expect(inward!).toBeLessThan(base + 0.608);
  expect(
    altitudeAt({ x: start!.x - forward.x * 0.002, z: start!.z - forward.z * 0.002 }),
  ).toBeUndefined();
});

test("413-补1、补2 • 石压顶连续爬升，花坛短边只保留石墙", () => {
  const left = sides[0]!;
  const heights = left.slice(1).map((point) => altitudeAt(point));
  expect(heights.at(-1)).toBeCloseTo(base + plaza + 0.206, 4);
  for (let i = 1; i < heights.length; i++)
    expect(heights[i]!).toBeGreaterThanOrEqual(heights[i - 1]! - 1e-5);
  const upperRight = sides[1]!.at(-1)!;
  const outerTop = garden.at(-2)!,
    outerFoot = garden.at(-1)!;
  expect(altitudeAt(outerTop)).toBeCloseTo(base + plaza + 0.396, 4);
  for (const point of [midpoint(upperRight, outerTop), midpoint(outerTop, outerFoot)]) {
    expect(altitudeAt(point)!).toBeGreaterThan(base + plaza + 0.23);
    expect(altitudeAt(point)!).toBeLessThan(base + plaza + 0.27);
    expect(altitudeAt(point, rail)).toBeUndefined();
  }
  expect(altitudeAt(midpoint(outerFoot, sides[1]![0]!), rail)).toBeCloseTo(base + plaza + 0.981, 4);
});

test("413-补6、补8 • 墙体两面均能被拾取并维持原有厚度", () => {
  for (const [path, width] of [
    [sides[0]!, 0.48],
    [sides[1]!, 0.56],
  ] as const) {
    const a = path[5]!,
      b = path[6]!;
    const point = midpoint(a, b);
    const normal = new Vector3(a.z - b.z, 0, b.x - a.x).normalize();
    for (const side of [-1, 1]) {
      const origin = new Vector3(point.x, base + 0.22, point.z).addScaledVector(normal, side);
      const ray = new Raycaster(origin, normal.clone().multiplyScalar(-side), 0, 1);
      expect(ray.intersectObjects(stone, false)[0]?.distance).toBeCloseTo(1 - width / 2, 4);
    }
  }
});

test("413-补5、补8 • 贴墙两路和中路通行，墙面配有实体碰撞", () => {
  const blocked = (point: Point, foot: number) =>
    site.floor.blocked(point.x, point.z, foot + 0.05, foot + 1.8, 0.34);
  for (const band of westRuns) {
    for (const t of [0.02, 0.25, 0.5, 0.75, 0.98]) {
      const h = base + (band.at + Math.ceil(band.count * t)) * artsSteps.rise;
      for (const lane of [0, 1]) expect(blocked(arcPoint(band, t, lane), h)).toBe(true);
      for (const lane of [0.06, 0.5, 0.94]) expect(blocked(arcPoint(band, t, lane), h)).toBe(false);
    }
  }
  expect(blocked(gateFrame, base + plaza)).toBe(false);
  const [start, end] = artsWalk;
  for (const t of [0, 0.1, 0.25, 0.5, 1]) {
    const point = { x: start!.x + t * (end!.x - start!.x), z: start!.z + t * (end!.z - start!.z) };
    expect(blocked(point, base)).toBe(false);
  }
});
