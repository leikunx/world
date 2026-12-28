import { expect, test } from "bun:test";
import {
  type BufferGeometry,
  CanvasTexture,
  Color,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Raycaster,
  Scene,
  Vector3,
} from "three";
import { Campus, post } from "../src/pages/home/campus";
import { distantShapes } from "../src/pages/home/detail-shapes";
import { Game } from "../src/pages/home/game";
import { gradeTiles } from "../src/pages/home/grades";
import { haiyunSports } from "../src/pages/home/haiyun-sports";
import { canopy, flowers } from "../src/pages/home/plants";
import { grid } from "../src/pages/home/relief";
import { sportsPoint } from "../src/pages/home/sports-coordinates";

function capClearance(shape: BufferGeometry, matrix: Matrix4, ground: Scene, label: string) {
  const positions = shape.getAttribute("position");
  const index = shape.getIndex()!;
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const p = new Vector3();
  let embedded = Infinity;
  let exposed = Infinity;
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(positions, index.getX(i));
    b.fromBufferAttribute(positions, index.getX(i + 1));
    c.fromBufferAttribute(positions, index.getX(i + 2));
    if (a.y !== b.y || a.y !== c.y) continue;
    const top = a.y > 0;
    // Sample the cap interior and edges: the refined bank can cross a cap
    // between its vertices and sits below the physics surface.
    for (let j = 0; j <= 4; j++) {
      for (let k = 0; k <= 4 - j; k++) {
        p.copy(a)
          .multiplyScalar(1 - (j + k) / 4)
          .addScaledVector(b, j / 4)
          .addScaledVector(c, k / 4)
          .applyMatrix4(matrix);
        ray.ray.origin.set(p.x, 100, p.z);
        const hit = ray.intersectObjects(ground.children, false)[0];
        expect(hit, label).toBeDefined();
        if (top) exposed = Math.min(exposed, p.y - hit!.point.y);
        else embedded = Math.min(embedded, hit!.point.y - p.y);
      }
    }
  }
  expect(embedded, label).toBeLessThan(Infinity);
  expect(exposed, label).toBeLessThan(Infinity);
  expect(embedded, label).toBeGreaterThan(0.05);
  expect(exposed, label).toBeGreaterThan(0.25);
}

for (const high of [false, true]) {
  test(`Haiyun sports lamp caps contact the rendered bank, high=${high}`, () => {
    const game = new Game();
    const scene = new Scene();
    const campus = Campus.forWorld(scene, game, high);
    campus.sign = () => {};
    const material = new MeshLambertMaterial();
    haiyunSports(campus);
    campus.flush(
      new Map([
        [canopy, material],
        [flowers, material],
      ]),
    );
    const posts: { tint: string; matrix: Matrix4 }[] = [];
    const color = new Color();
    for (const mesh of scene.children) {
      if (!(mesh instanceof InstancedMesh) || mesh.geometry !== post) continue;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getColorAt(i, color);
        const tint = color.getHexString();
        if (tint !== "21454a" && tint !== "a2acac") continue;
        const matrix = new Matrix4();
        mesh.getMatrixAt(i, matrix);
        posts.push({ tint, matrix });
      }
    }

    const shapes = high ? [post, distantShapes.get(post)!] : [post];
    const texture = new CanvasTexture();
    for (const u of [5.46, 78.44]) {
      for (const v of [19, 72, 103, 142, 174, 206, 250, 296]) {
        const [x, z] = sportsPoint(u, v);
        const label = `lamp (${u}, ${v})`;
        const fixture = posts.filter(
          ({ matrix }) => Math.hypot(matrix.elements[12]! - x, matrix.elements[14]! - z) < 0.001,
        );
        expect(fixture.map(({ tint }) => tint).sort(), label).toEqual(["21454a", "a2acac"]);
        const ground = new Scene();
        const i = Math.floor((x - 0.25 - grid.x) / grid.step);
        const j = Math.floor((z - 0.25 - grid.z) / grid.step);
        for (const _ of gradeTiles(ground, material, texture, { i, j, dx: 2, dz: 2 })) {
          // Build only the terrain cells covering this fixture footprint.
        }
        for (const shape of shapes)
          for (const { tint, matrix } of fixture)
            capClearance(shape, matrix, ground, `${label} #${tint}`);

        const collision = game.obstacles.find(
          (item) => Math.hypot(item.x - x, item.z - z) < 0.001 && item.height === 9.9,
        );
        expect(collision?.outline, label).toHaveLength(4);
        expect(collision?.w, label).toBe(0.76);
        expect(collision?.d, label).toBe(0.76);
      }
    }
  });
}
