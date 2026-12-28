import { staticRays } from "./camera-occlusion";
import { expect, test } from "bun:test";
import * as T from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { gradeTiles, groundMap, sportsTurfColor } from "../src/pages/home/grades";
import { fieldOutline, haiyunSports } from "../src/pages/home/haiyun-sports";
import { grid, terrainHeight } from "../src/pages/home/relief";

test("the original sports surround is painted once onto each quality of terrain atlas", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  try {
    for (const high of [false, true]) {
      const paths: number[][][] = [];
      let path: number[][] = [];
      let finish = "";
      const context = {
        fillStyle: "",
        fillRect() {},
        scale() {},
        translate() {},
        beginPath() {
          path = [];
        },
        moveTo(x: number, z: number) {
          path.push([x, z]);
        },
        lineTo(x: number, z: number) {
          path.push([x, z]);
        },
        setLineDash() {},
        stroke() {
          finish = "road";
        },
        fill() {
          if (this.fillStyle !== sportsTurfColor) return;
          expect(finish).toBe("road");
          paths.push(path);
          finish = "sports";
        },
      };
      Object.defineProperty(globalThis, "document", {
        value: { createElement: () => ({ getContext: () => context }) },
        configurable: true,
      });
      const texture = groundMap(high);
      expect(paths).toEqual([fieldOutline]);
      expect(finish).toBe("sports");
      expect(texture.image.width).toBe(grid.cols * grid.step * (high ? 1 : 0.5));
      texture.dispose();
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

test("the archived wall approach sees smooth normals on the terrain that supports the player", () => {
  const scene = new T.Scene();
  const game = new Game();
  const material = new T.MeshLambertMaterial();
  const atlas = new T.CanvasTexture({} as HTMLCanvasElement);
  for (const _ of gradeTiles(scene, material, atlas, {
    i: (1248 - grid.x) / grid.step,
    j: (-656 - grid.z) / grid.step,
    dx: 24,
    dz: 24,
  })) {
    // Keep the tile and its refined bank, as in the district renderer.
  }
  const campus = new Campus(scene, game);
  campus.sign = () => {};
  haiyunSports(campus);
  scene.updateMatrixWorld(true);
  const ground = scene.children.filter((mesh) => mesh instanceof T.Mesh && mesh.userData.ground);

  const camera = new T.PerspectiveCamera(61, 880 / 518, 0.12, 2400);
  camera.position.set(1294.177802482906, 15.086306847864776, -607.9731322606234);
  const forward = new T.Vector3(-0.7541328339291602, 0.36896468834367746, 0.5432759221108798);
  camera.lookAt(camera.position.clone().add(forward));
  camera.updateMatrixWorld(true);
  const ray = new T.Raycaster();
  const castStatic = staticRays(ground);
  const screen = new T.Vector2(0, 1 - (2 * 195) / 518);
  const angles: number[] = [];
  let previous: T.Vector3 | undefined;
  for (let x = 180; x <= 620; x += 3) {
    screen.x = (2 * x) / 880 - 1;
    ray.setFromCamera(screen, camera);
    const hit = castStatic(ray)[0]!;
    const { x: worldX, y, z } = hit.point;
    expect((hit.object as T.Mesh).material).toBe(material);
    expect(y).toBeCloseTo(terrainHeight(worldX, z) - 0.034, 4);
    const normal = hit.normal!;
    // Raycaster turns an interpolated normal toward the ray at grazing angles.
    if (normal.y < 0) normal.negate();
    if (previous) angles.push(T.MathUtils.radToDeg(normal.angleTo(previous)));
    previous = normal;
  }
  angles.sort((a, b) => a - b);
  expect(angles[Math.floor(angles.length * 0.95)]).toBeLessThan(8);
  expect(angles.at(-1)).toBeLessThan(27);
});
