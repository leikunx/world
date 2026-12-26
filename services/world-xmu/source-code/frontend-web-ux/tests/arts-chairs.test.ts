import { expect, test } from "bun:test";
import { InstancedMesh, Matrix4, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { distantShapes } from "../src/pages/home/detail-shapes";
import { Game } from "../src/pages/home/game";
import { base, frame, level, north, west } from "../src/pages/home/arts/axes";
import { Site } from "../src/pages/home/arts/frame";
import { chairs, hallAt, nearestChair, type Chair } from "../src/pages/home/arts/chair-plan";
import { cushionPose, setOccupied } from "../src/pages/home/arts/chair-cushion";
import { auditoriumSeats, smallHallSeats } from "../src/pages/home/arts/seats";

const main = chairs.filter((chair) => chair.hall === "main");
const small = chairs.filter((chair) => chair.hall === "small");

test("every audience chair has a unique address and belongs to its hall", () => {
  expect(main).toHaveLength(365);
  expect(small).toHaveLength(56);
  expect(new Set(chairs.map((chair) => chair.id)).size).toBe(chairs.length);
  expect(new Set(chairs.map(({ x, y, z }) => `${x},${y},${z}`)).size).toBe(chairs.length);
  expect(new Set(main.map((chair) => chair.section))).toEqual(
    new Set(["centre", "left", "right", "gallery-left", "gallery-right"]),
  );
  for (const chair of chairs) {
    expect(hallAt(chair.x, chair.y, chair.z)).toBe(chair.hall);
    expect(nearestChair(chair.hall, chair.x, chair.y, chair.z)).toBe(chair);
  }
});

test("hall entry follows the rake and galleries and excludes other storeys and foyers", () => {
  const at = (u: number, y: number, v: number) => {
    const p = frame(west, u, v);
    return hallAt(p.x, base + y, p.z);
  };
  expect(at(14, level(1) + 0.6, 14.38)).toBe("main");
  expect(at(9.5, level(1) + 0.6 + 0.135 * 7, 21.55)).toBe("main");
  expect(at(4.65, level(2), 22.5)).toBe("main");
  expect(at(23.38, level(2), 22.5)).toBe("main");
  expect(at(14, level(2), 31.1)).toBe("main");
  expect(at(14, level(0), 14.38)).toBeUndefined();
  expect(at(14, level(2), 14.38)).toBeUndefined();
  expect(at(14, level(3), 14.38)).toBeUndefined();
  expect(at(25, level(1) + 0.6, 14.95)).toBeUndefined();
  const lecture = frame(north, 38.68, -20.44);
  expect(hallAt(lecture.x, base + level(0), lecture.z)).toBe("small");
  expect(hallAt(lecture.x, base + level(1), lecture.z)).toBeUndefined();
  const smallFoyer = frame(north, 40.21, -20.44);
  expect(hallAt(smallFoyer.x, base + level(0), smallFoyer.z)).toBeUndefined();
});

test("equal addresses pick the same 1-based chair following the row order", () => {
  const a = main[0]!,
    b = main[1]!;
  expect(a.number).toBe(1);
  expect(b.number).toBe(2);
  expect(nearestChair("main", (a.x + b.x) / 2, a.y, (a.z + b.z) / 2)).toBe(a);
});

test("426 · 空厅收起的坐垫止于扶手附近，露出背垫绗缝与下端支脚", () => {
  // The photo fixes relative proportions, not the physical hinge dimensions.
  const closed = cushionPose(false);
  const half = Math.cos(closed.pitch) * 0.245;
  expect(closed.y - half).toBeGreaterThan(0.065);
  expect(closed.y - half).toBeLessThan(0.18);
  expect(closed.y + half).toBeCloseTo(0.61, 1);
  expect(closed.y + half).toBeLessThan(0.66);
  const down = cushionPose(true);
  expect(down.y).toBeCloseTo(0.433, 5);
  expect(down.z).toBeCloseTo(0, 5);
  expect(down.pitch).toBeCloseTo(-Math.PI / 2, 5);
});

function cushionBatches(scene: Scene) {
  const meshes: InstancedMesh[] = [];
  scene.traverse((node) => {
    if (node instanceof InstancedMesh && node.geometry.userData.artsFoldingCushion) {
      meshes.push(node);
    }
  });
  return meshes;
}

function findCushion(scene: Scene, chair: Chair) {
  const pose = cushionPose(false);
  const p = frame(chair, 0, pose.z);
  const expected = new Vector3(p.x, chair.y + pose.y, p.z);
  const m = new Matrix4();
  const position = new Vector3();
  for (const mesh of cushionBatches(scene)) {
    for (let index = 0; index < mesh.count; index++) {
      mesh.getMatrixAt(index, m);
      if (position.setFromMatrixPosition(m).distanceTo(expected) < 0.003) {
        return { mesh, index, closed: m.clone() };
      }
    }
  }
  throw Error(`Missing cushion ${chair.id}`);
}

function makeStaging() {
  const scene = new Scene();
  const c = Campus.forWorld(scene, new Game(), false);
  const s = new Site(c);
  auditoriumSeats(s, level(1));
  smallHallSeats(s);
  c.flush();
  return scene;
}

test("selection lowers one real cushion, recovers the last one and leaves its neighbor raised", () => {
  const scene = makeStaging();
  expect(cushionBatches(scene).reduce((n, mesh) => n + mesh.count, 0)).toBe(chairs.length);
  const a = main[0]!,
    other = main[1]!,
    b = small[0]!;
  const lower = findCushion(scene, a),
    still = findCushion(scene, other),
    lecture = findCushion(scene, b);
  const current = new Matrix4();
  setOccupied(scene, a);
  lower.mesh.getMatrixAt(lower.index, current);
  expect(current.equals(lower.closed)).toBe(false);
  const p = new Vector3().setFromMatrixPosition(current);
  expect(p.x).toBeCloseTo(a.x, 3);
  expect(p.z).toBeCloseTo(a.z, 3);
  expect(p.y).toBeCloseTo(a.y + cushionPose(true).y, 3);
  still.mesh.getMatrixAt(still.index, current);
  expect(current.equals(still.closed)).toBe(true);

  setOccupied(scene, b);
  lower.mesh.getMatrixAt(lower.index, current);
  expect(current.equals(lower.closed)).toBe(true);
  lecture.mesh.getMatrixAt(lecture.index, current);
  expect(current.equals(lecture.closed)).toBe(false);
  setOccupied(scene);
  lecture.mesh.getMatrixAt(lecture.index, current);
  expect(current.equals(lecture.closed)).toBe(true);
});

test("a late district and its shared distance proxy adopt and clear the same occupied seat", () => {
  const staged = makeStaging();
  const scene = new Scene();
  const chair = main.find((p) => p.section === "gallery-right")!;
  const { mesh, index, closed } = findCushion(staged, chair);
  const farShape = distantShapes.get(mesh.geometry)!;
  const proxy = new InstancedMesh(farShape, mesh.material, 0);
  proxy.count = mesh.count;
  proxy.instanceMatrix = mesh.instanceMatrix;
  const m = new Matrix4();

  setOccupied(scene, chair);
  scene.add(...staged.children.slice());
  scene.add(proxy);
  proxy.getMatrixAt(index, m);
  expect(m.equals(closed)).toBe(false);
  setOccupied(scene);
  proxy.getMatrixAt(index, m);
  expect(m.equals(closed)).toBe(true);
});
