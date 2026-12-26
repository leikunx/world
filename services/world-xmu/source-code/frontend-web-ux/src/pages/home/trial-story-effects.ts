import * as T from "three";
import type { Game } from "./game";
import { tunnelFloor, tunnelZ } from "./relief";
import type { StoryId, StoryRun } from "./trial-story";

export type StoryEffects = {
  draw(run: StoryRun, game: Game): void;
  dispose(): void;
};

type Point = [number, number, number];
type Face = [number, Point, Point, Point];

function enamel(parent: T.Group, name: string, faces: Face[]) {
  const positions: number[] = [],
    colors: number[] = [];
  const paint = new T.Color();
  for (const [color, ...points] of faces) {
    paint.setHex(color);
    for (const point of points) {
      positions.push(...point);
      colors.push(paint.r, paint.g, paint.b);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const object = new T.Mesh(geometry, material);
  object.name = name;
  parent.add(object);
  return object;
}

function sword(parent: T.Group) {
  const sword = new T.Group();
  sword.name = "青瓷飞剑";
  parent.add(sword);
  const point: Point = [0, 0, -1.82],
    heel: Point = [0, 0, 0.53];
  const ridge: Point = [0, 0.075, 0.14];
  const faces: Face[] = [];
  for (const side of [-1, 1]) {
    const edge: Point = [0.23 * side, 0, 0.31];
    const shoulder: Point = [0.27 * side, -0.01, 0.51];
    const guard: Point = [0.46 * side, 0, 0.67];
    faces.push(
      [0xc6fdf1, point, edge, ridge],
      [0x74cdb8, edge, heel, ridge],
      [0x24978e, shoulder, heel, point],
      [0xdebf77, guard, heel, [0, 0.04, 0.77]],
      [0x6f9d93, [0, 0.07, 1.01], [side * 0.07, 0, 0.69], [side * 0.078, -0.02, 1.15]],
      [0x98f5de, [side * 0.1, 0, 1.15], [0, 0.055, 1.08], [0, 0, 1.28]],
    );
  }
  enamel(sword, "青刃与金色剑格", faces);
  const wake = enamel(sword, "剑风", [
    [0x58f9d6, [-0.15, 0, 1.02], [0.13, 0.02, 1.02], [-0.036, 0.58, 10.3]],
    [0x90eeff, [-0.34, 0.04, 0.5], [-0.26, 0.03, 0.5], [-0.8, 0.26, 6.8]],
    [0xe1f9c9, [0.29, 0.04, 0.63], [0.36, 0.04, 0.63], [0.81, 0.43, 7.7]],
  ]);
  wake.material.transparent = true;
  wake.material.depthWrite = false;
  return { sword, wake };
}

function swordScene(root: T.Group, reduced: boolean): StoryEffects["draw"] {
  const main = sword(root);
  const companion = sword(root);
  const curve = (age: number, seconds: number) => T.MathUtils.smoothstep(age, 0, seconds);
  return (run, game) => {
    root.visible = run.joinedAt !== undefined;
    if (run.joinedAt === undefined) return;
    const p = game.subject;
    root.position.set(p.x, game.height + 0.08, p.z);
    root.rotation.y = -p.yaw;
    const age = run.elapsed - run.joinedAt;
    const arrive = curve(age, reduced ? 0.36 : 1.13);
    main.sword.position.set(
      (1 - arrive) * 13,
      -(1 - arrive) * Math.min(33, game.height - 1),
      (1 - arrive) * -27,
    );
    main.sword.rotation.set((1 - arrive) * 0.7, (1 - arrive) * -0.58, (1 - arrive) * 0.74);
    main.sword.scale.setScalar(1.17 + 0.2 * (1 - arrive));
    main.wake.material.opacity = reduced ? 0.3 : 0.35 + (1 - arrive) * 0.48;
    main.wake.scale.z = 1 + Math.min(0.9, game.speed / 100);
    companion.sword.visible = run.finishedAt !== undefined;
    if (run.finishedAt === undefined) return;
    const enter = curve(run.elapsed - run.finishedAt, reduced ? 0.38 : 1.05);
    companion.sword.position.set(
      -2.8 - (1 - enter) * 6,
      0.48 + (1 - enter) * 1.7,
      -2 + (1 - enter) * 10,
    );
    companion.sword.rotation.z = (1 - enter) * -0.36;
    companion.sword.scale.setScalar(0.95);
    companion.wake.material.opacity = 0.48 * enter;
  };
}

function carvedWing(parent: T.Group) {
  const faces: Face[] = [];
  const shoulder: Point = [0.025, 0, 0.02];
  const edges: Point[] = [
    [0.58, 0.51, 0.1],
    [1.2, 0.63, 0.23],
    [1.79, 0.5, 0.28],
    [2.26, 0.42, 0.4],
    [1.92, 0.14, 0.76],
    [1.65, -0.14, 0.78],
    [1.17, -0.36, 0.74],
    [0.74, -0.41, 0.63],
  ];
  const vein: Point = [0.94, 0.16, 0.3];
  for (const [i, tip] of edges.entries()) {
    const before = edges[i - 1] ?? shoulder;
    const root: Point = [tip[0] * 0.42 + before[0] * 0.58, before[1] - 0.13, before[2] + 0.03];
    faces.push(
      [i % 2 ? 0x46366e : 0x272447, shoulder, tip, vein],
      [0x5e448b, vein, tip, root],
      [i % 2 ? 0xcab0ff : 0x8372b4, vein, tip, [tip[0] - 0.04, tip[1] - 0.035, tip[2] + 0.04]],
    );
  }
  return enamel(parent, "月夜翎翼", faces);
}

function featherScene(root: T.Group, reduced: boolean): StoryEffects["draw"] {
  const tip: Point = [1.25, 0.38, 0],
    quill: Point = [-1.2, -0.32, -0.02];
  const feather = enamel(root, "壁画黑羽", [
    [0xbfa8ff, quill, [-0.33, 0.08, -0.02], tip],
    [0x272144, tip, [-0.2, 0.42, 0.005], [-0.9, -0.04, 0.005]],
    [0x554083, tip, [-0.94, -0.19, 0.016], [0.1, -0.14, 0.014]],
    [0x423268, tip, [0.2, 0.31, 0.014], [-0.35, 0.15, 0.014]],
    [0xeee1ff, tip, [-0.9, -0.27, 0.035], [-0.53, -0.21, 0.035]],
    [0xab8add, [-1.46, -0.27, 0.017], [-1.77, -0.34, 0.017], [-1.56, -0.16, 0.017]],
    [0x8e77c7, [-1.91, -0.11, 0.015], [-2.13, -0.17, 0.02], [-1.97, -0.02, 0.014]],
  ]);
  const wings = new T.Group();
  root.add(wings);
  const right = carvedWing(wings),
    left = carvedWing(wings);
  left.scale.x = -1;
  let cursor: number | undefined;
  let previous = 0;
  return (run, game) => {
    const p = game.subject;
    const time = run.elapsed;
    const dt = Math.min(0.1, time - previous);
    previous = time;
    wings.visible = run.finished;
    feather.visible = !run.finished;
    if (run.finishedAt !== undefined) {
      const age = time - run.finishedAt;
      const open = T.MathUtils.smoothstep(age, 0, reduced ? 0.22 : 0.86);
      const flap = reduced ? 0 : Math.sin(age * 5.5) * Math.exp(-age * 2.2) * 0.48;
      wings.position.set(p.x, game.height + 1.33, p.z);
      wings.rotation.y = -p.yaw;
      wings.scale.setScalar(0.42 + open * 0.81);
      right.rotation.z = (1 - open) * 1.06 + flap;
      left.rotation.z = -right.rotation.z;
      return;
    }
    const gate = run.target;
    if (!gate) return;
    // Wait at the next marker. On a missed gate, the guide turns with the arrow.
    const next = p.x + T.MathUtils.clamp(gate.x - p.x, -12, 15 + Math.min(8, game.speed * 0.21));
    cursor =
      cursor === undefined || Math.abs(cursor - next) > 70
        ? next
        : T.MathUtils.lerp(cursor, next, 1 - Math.exp(-dt * 5));
    const shine = reduced ? 0 : Math.sin(time * 2.7);
    const z = tunnelZ(cursor) + 2.82;
    feather.position.set(
      cursor,
      (game.underground || cursor < 805.4 ? tunnelFloor : game.height) + 2.25 + shine * 0.22,
      z,
    );
    feather.rotation.y = run.missed && gate.x < p.x ? Math.PI : 0;
    feather.rotation.z = shine * 0.15;
    feather.scale.setScalar(1.06 + shine * 0.045);
  };
}

export function makeStoryEffects(scene: T.Scene, id: StoryId): StoryEffects {
  const root = new T.Group();
  root.name = id === "sword" ? "演武试剑 · 飞剑" : "隧道追影 · 黑羽";
  scene.add(root);
  const reduced =
    typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const draw = id === "sword" ? swordScene(root, reduced) : featherScene(root, reduced);
  return {
    draw,
    dispose() {
      root.removeFromParent();
      root.traverse((child) => {
        if (!(child instanceof T.Mesh)) return;
        child.geometry.dispose();
        (child.material as T.Material).dispose();
      });
    },
  };
}
