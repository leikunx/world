import { staticRays } from "./camera-occlusion";
import { expect, test } from "bun:test";
import * as T from "three";
import recreation from "../../../data/osm/recreation.json" with { type: "json" };
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { map } from "../src/pages/home/geography";
import { gradeTiles, groundMap, sportsTurfColor } from "../src/pages/home/grades";
import { fieldOutline, haiyunSports } from "../src/pages/home/haiyun-sports";
import { grid, terrainHeight } from "../src/pages/home/relief";
import { sportsPoint } from "../src/pages/home/sports-coordinates";

const [, width, , drive] = map.roads.find(([id]) => id === 479151597)!;

test("the original sports surround is painted once onto each quality of terrain atlas", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  try {
    for (const high of [false, true]) {
      const paths: number[][][] = [];
      let path: number[][] = [];
      const overlappingLayers: (string | [number, number[]])[] = [];
      let dash: number[] = [];
      const context = {
        fillStyle: "",
        lineWidth: 0,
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
        setLineDash(values: number[]) {
          dash = values;
        },
        stroke() {
          if (
            path.length === drive.length &&
            drive.every(([x, z], i) => path[i]![0] === x && path[i]![1] === z)
          )
            overlappingLayers.push([this.lineWidth, dash]);
        },
        fill() {
          if (this.fillStyle !== sportsTurfColor) return;
          paths.push(path);
          overlappingLayers.push("sports");
        },
      };
      Object.defineProperty(globalThis, "document", {
        value: { createElement: () => ({ getContext: () => context }) },
        configurable: true,
      });
      const texture = groundMap(high);
      expect(paths).toEqual([fieldOutline]);
      expect(paths).toEqual(recreation.sports_centre.w1587334089.outer);
      // The original polygon overlaps the drive. Its turf must leave all
      // three passes of this particular road visible, including the dashes.
      expect(drive).toEqual([
        [1310, -573],
        [1182, -708.7],
      ]);
      expect(width).toBe(10);
      expect(overlappingLayers).toEqual([
        "sports",
        [width + 2, []],
        [width, []],
        [high ? 0.34 : 0.55, [3, 3]],
      ]);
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
  // Retain the archived footprint, bearing, projection and scan line. The
  // former absolute eye is underground and its upward rays now face sky.
  const eyeX = 1294.177802482906,
    eyeZ = -607.9731322606234;
  camera.position.set(eyeX, terrainHeight(eyeX, eyeZ) + 1.72, eyeZ);
  const forward = new T.Vector3(-0.7541328339291602, 0, 0.5432759221108798).normalize();
  const [a, b] = drive;
  const normal = new T.Vector3(a![1] - b![1], 0, b![0] - a![0]).normalize();
  const across = new T.Vector3(eyeX - a![0], 0, eyeZ - a![1]).dot(normal);
  const ray = new T.Raycaster();
  const castStatic = staticRays(ground);
  const screen = new T.Vector2(0, 1 - (2 * 195) / 518);
  const rowPitch = Math.atan(screen.y * Math.tan(T.MathUtils.degToRad(camera.fov / 2)));
  // Scan the archived opening-mesh witness strip, then both shoulders and
  // the centre of the mapped road along the same bearing.
  const [x, z] = sportsPoint(4.25, 208.54);
  const verge = new T.Vector3(x - a![0], 0, z - a![1]).dot(normal);
  for (const offset of [verge, width / 2, 0, -width / 2]) {
    const distance = (offset - across) / forward.dot(normal);
    expect(distance).toBeGreaterThan(0);
    const target = camera.position.clone().addScaledVector(forward, distance);
    target.y = terrainHeight(target.x, target.z) - 0.034;
    camera.lookAt(target);
    camera.rotateX(-rowPitch);
    camera.updateMatrixWorld(true);
    const angles: number[] = [];
    let previous: T.Vector3 | undefined;
    for (let x = 180; x <= 620; x += 3) {
      screen.x = (2 * x) / 880 - 1;
      ray.setFromCamera(screen, camera);
      const [hit] = castStatic(ray).sort((a, b) => a.distance - b.distance);
      expect(hit).toBeDefined();
      const { x: worldX, y, z } = hit!.point;
      expect((hit!.object as T.Mesh).material).toBe(material);
      expect(y).toBeCloseTo(terrainHeight(worldX, z) - 0.034, 4);
      const n = hit!.normal!;
      // Raycaster turns an interpolated normal toward the ray at grazing angles.
      if (n.y < 0) n.negate();
      if (previous) angles.push(T.MathUtils.radToDeg(n.angleTo(previous)));
      previous = n;
    }
    expect(angles).toHaveLength(146);
    angles.sort((a, b) => a - b);
    expect(angles[Math.floor(angles.length * 0.95)]).toBeLessThan(8);
    expect(angles.at(-1)).toBeLessThan(27);
  }
});
