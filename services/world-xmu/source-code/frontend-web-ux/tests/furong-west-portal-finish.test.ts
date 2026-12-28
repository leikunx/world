import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus, cube } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { murals } from "../src/pages/home/mural-catalog";
import { borePoint, boreStation, wallPoint } from "../src/pages/home/mural-space";
import { passages } from "../src/pages/home/passages";
import { canopy } from "../src/pages/home/plants";
import { tunnelGarden } from "../src/pages/home/postcard-tunnel";
import { tunnelFloor, tunnelYaw } from "../src/pages/home/relief";

function recordCanvas() {
  let path: number[][] = [];
  const strokes: { width: number; color: string; points: number[][] }[] = [];
  const context = {
    lineWidth: 0,
    strokeStyle: "",
    scale() {},
    translate() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    fill() {},
    beginPath: () => (path = []),
    moveTo: (x: number, y: number) => path.push([x, y]),
    lineTo: (x: number, y: number) => path.push([x, y]),
    stroke() {
      strokes.push({ width: this.lineWidth, color: this.strokeStyle, points: path });
    },
  };
  return { width: 0, height: 0, strokes, getContext: () => context };
}

function build(high: boolean) {
  const canvas: ReturnType<typeof recordCanvas>[] = [];
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas[canvas.push(recordCanvas()) - 1] },
  });
  const game = new Game();
  const scene = new T.Scene();
  const c = new Campus(scene, game, high);
  const signs: Parameters<Campus["sign"]>[] = [];
  const setSign = c.sign.bind(c);
  c.sign = (...args) => {
    signs.push(args);
    setSign(...args);
  };
  try {
    c.lot = "芙蓉隧道";
    for (const _ of passages(c)) {
      // Advance the scenery generator to completion.
    }
    tunnelGarden(c);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { scene, game, c, canvas, signs };
}

for (const high of [false, true])
  test(`west wall vines stay thin, deterministic and off the raised title · high=${high}`, () => {
    const { c, canvas, scene, signs, game } = build(high);
    expect(canvas).toHaveLength(2);
    const west = canvas[0]!;
    const east = canvas[1]!;
    expect(west.width).toBe(high ? 1536 : 896);
    expect(west.strokes).toEqual(build(high).canvas[0]!.strokes);
    expect(east.strokes).toHaveLength(34);
    expect(east.strokes.every(({ color }) => color === "#beaa86")).toBe(true);
    const trunks = west.strokes.filter(({ color }) => color === "#594536");
    const branches = west.strokes.filter(({ points }) => points.length === 3);
    expect(trunks.length).toBeGreaterThan(250);
    expect(branches.length).toBeGreaterThan(80);
    expect(Math.max(...trunks.map(({ width }) => width))).toBeLessThan(0.046);
    expect(Math.min(...trunks.map(({ width }) => width))).toBeLessThan(0.007);

    const point = (x: number, z: number) => borePoint(-z, x, 0);
    for (const { points } of [...trunks, ...branches])
      for (const [x, y] of points as [number, number][]) {
        expect(Math.abs(x) >= 1.85 || y <= -6.03 || y >= -4.9).toBe(true);
        expect((x / 4.48) ** 2 + (Math.max(-y - 1.24, 0) / 3.95) ** 2).toBeGreaterThanOrEqual(1);
      }
    expect(
      signs
        .slice(0, 4)
        .map(([title]) => title)
        .join(""),
    ).toBe("芙蓉隧道");
    expect(
      signs
        .slice(0, 4)
        .every(([, , , z, , , , color]) => Math.abs(z - 1.122) < 0.001 && color === "#dfbe72"),
    ).toBe(true);
    expect(signs.slice(4, 8).map(([title]) => title)).toEqual(["禁行", "机动车", "禁行", "机动车"]);
    expect(
      c.bins.get(canopy)!.some(({ matrix: { elements: m } }) => {
        const x = m[12]! + 198.4;
        const z = m[14]! + 116.9;
        const along = x * Math.cos(tunnelYaw) - z * Math.sin(tunnelYaw);
        const across = x * Math.sin(tunnelYaw) + z * Math.cos(tunnelYaw);
        return along > -1.5 && along < 0 && Math.abs(across) < 6.8 && m[13]! - tunnelFloor > 3.8;
      }),
    ).toBe(false);
    for (const x of [-5.28, 5.28]) {
      const [u, , v] = point(x, 0);
      expect(
        game.obstacles.some((b) => Math.hypot(b.x - u, b.z - v) < 0.001 && b.height === 5.6),
      ).toBe(true);
    }
    for (const finish of ["west-portal", "west-trim"]) {
      const material = scene.userData.tunnelFinishes[finish] as T.MeshLambertMaterial;
      const shader = {
        ...T.ShaderLib.lambert,
        uniforms: {},
      } as Parameters<T.Material["onBeforeCompile"]>[0];
      material.onBeforeCompile(shader, {} as T.WebGLRenderer);
      expect(shader.vertexShader).toContain("vPortalPoint = position;");
      expect(shader.fragmentShader).toContain("diffuseColor.rgb *=");
    }
    expect(scene.userData.tunnelFinishes["east-trim"].color.getHex()).toBe(0xf0eada);
  });

test("walk and ride through the west portal in both directions with scenery collisions", () => {
  for (const bike of [false, true])
    for (const direction of [-1, 1]) {
      const { game } = build(bike);
      const [x, , z] = borePoint(-9 * direction, 0, 0);
      expect(game.teleport({ x, z }, (direction * Math.PI) / 2 - tunnelYaw)).toBe(true);
      if (bike) game.toggleBike();
      const before = game.relocations;
      for (let i = 0; i < 600; i++) {
        if (boreStation(game.player.x, game.player.z) * direction > 7) break;
        game.tick(1 / 60, 0, 1, false, false);
      }
      expect(boreStation(game.player.x, game.player.z) * direction).toBeGreaterThan(7);
      expect(game.underground).toBe(direction > 0);
      expect(game.relocations).toBe(before);
    }
});

function sightLine(origin: T.Vector3, point: readonly [number, number, number]) {
  const direction = new T.Vector3(...point).sub(origin);
  return new T.Raycaster(origin, direction.clone().normalize(), 0.001, direction.length() - 0.001);
}

test("four west views remain open to the bore and the first murals beneath the overbuild", async () => {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: stock } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(stock);
  stock.updateMatrixWorld(true);
  const portalParts: T.Mesh[] = [];
  stock.traverse((child) => {
    if (child instanceof T.Mesh && ["west-portal", "west-trim"].includes(child.userData.finish))
      portalParts.push(child);
  });
  expect(portalParts).toHaveLength(2);

  const { c } = build(false);
  const glass = c.bins.get(cube)!.filter(({ color }) => color.getHex() === 0xa4aca9);
  expect(glass).toHaveLength(3);
  const local = (x: number, y: number, z: number) =>
    new T.Vector3(x, tunnelFloor + 6.55 + y, z)
      .applyAxisAngle(new T.Vector3(0, 1, 0), 0.195)
      .add(new T.Vector3(-189.15, 0, -121.95));
  const upper = c.bins
    .get(cube)!
    .filter(({ color }) => [0xeae6da, 0xa4aca9, 0xeeeae1, 0xf0ece2].includes(color.getHex()));
  const facade = upper.map(({ matrix }) => {
    const mesh = new T.Mesh(cube);
    mesh.matrixWorld.copy(matrix);
    return mesh;
  });
  for (const [x, y, z] of [
    [-213.03, 19.62, -115.67],
    [-207.88, 19.7, -117.03],
    [-207.21, 19.52, -116.17],
    [-204.08, 19.6, -116.51],
  ] as const) {
    const eye = new T.Vector3(x, y, z);
    for (const point of [
      borePoint(18, 0, 1.7),
      borePoint(13.5, 0, 4.176),
      ...murals.slice(0, 2).map((work) => wallPoint(work, 0.5, 1.9)),
    ]) {
      expect(sightLine(eye, point).intersectObjects([...portalParts, ...facade])).toHaveLength(0);
    }
  }
  const eye = new T.Vector3(-207.88, 19.7, -117.03);
  const window = local(-7.703, 6.62, 4.48);
  const eave = local(-7.67, 8.11, 4.48);
  for (const point of [window, eave]) {
    expect(sightLine(eye, point.toArray()).intersectObjects(portalParts)).toHaveLength(0);
    expect(sightLine(eye, point.toArray()).intersectObjects(facade).length).toBeGreaterThan(0);
  }
});
