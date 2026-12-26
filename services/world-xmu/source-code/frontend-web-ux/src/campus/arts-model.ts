import * as T from "three";
import {
  artsCanopy,
  artsCourt,
  artsFront,
  artsPassage,
  artsWalk,
  fan,
  gateFrame,
} from "../pages/home/arts-plan";
import {
  centreFront,
  gateStairs,
  exposedPlan,
  hallOval,
  hallVent,
  innerStairs,
  northApron,
  pier,
} from "../pages/home/arts/terrace-plan";
import { courtStone } from "../pages/home/arts/arc-stone";
import {
  frame,
  level,
  north,
  pitch,
  plaza,
  west,
  wings,
  type Frame,
} from "../pages/home/arts/axes";

const plaster = "#eeece4";
const concrete = "#d2cdc1";
const roof = "#bdbcb3";
const stone = "#9f9180";
const glass = "#4c6474";
const steel = "#455359";

// The campus viewer uses its historical grade. The game adds its own
// terrain base to the shared Arts floor elevations.
export function artsModel(clay: T.Material) {
  const group = new T.Group();
  group.name = "艺术学院";
  const cube = new T.BoxGeometry();
  const round = new T.CylinderGeometry(0.5, 0.5, 1, 40);
  const rock = new T.DodecahedronGeometry(0.5);
  const structure = new Map<T.BufferGeometry, { matrix: T.Matrix4; color: string }[]>();
  const paving = new Map<T.BufferGeometry, { matrix: T.Matrix4; color: string }[]>();
  const transform = new T.Object3D();
  function part(
    geometry: T.BufferGeometry,
    axes: Frame,
    x: number,
    z: number,
    width: number,
    depth: number,
    low: number,
    high: number,
    color: string,
    yaw: number,
    batches = structure,
    tilt = 0,
    endRise = 0,
  ) {
    const p = frame(axes, x, z, yaw);
    transform.position.set(p.x, (high + low) / 2, p.z);
    transform.rotation.set(tilt, p.yaw, 0, "YXZ");
    transform.scale.set(width, high - low, depth);
    transform.updateMatrix();
    // Offset the end faces of a unit box vertically, keeping the two
    // landing joints plumb. The side walls then share the tread batch.
    if (endRise) transform.matrix.elements[9] += endRise;
    const parts = batches.get(geometry) ?? [];
    parts.push({ matrix: transform.matrix.clone(), color });
    batches.set(geometry, parts);
  }

  function at(axes: Frame) {
    return {
      box(
        x: number,
        z: number,
        w: number,
        d: number,
        low: number,
        high: number,
        c = plaster,
        yaw = 0,
      ) {
        part(cube, axes, x, z, w, d, low, high, c, yaw);
      },
      column(
        x: number,
        z: number,
        w: number,
        d: number,
        low: number,
        high: number,
        c = plaster,
        yaw = 0,
      ) {
        part(round, axes, x, z, w, d, low, high, c, yaw);
      },
      ground(x: number, z: number, w: number, d: number, low: number, high: number, c: string) {
        part(cube, axes, x, z, w, d, low, high, c, 0, paving);
      },
    };
  }

  for (const wing of wings) {
    const { box } = at(wing.at);
    const left = wing.bays[0]!,
      right = wing.bays.at(-1)!;
    const middle = (left + right) / 2;
    const w = right - left;
    const d = wing.depth;
    box(middle, -d / 2, w, d, -0.5, plaza - 0.11, concrete);
    box(middle, (-d - 3.16) / 2, w - 0.24, d - 3.16 - 0.2, plaza - 0.11, level(wing.n) - 0.12);
    for (let i = 0; i < wing.n; i++) {
      const y = level(i),
        top = y + pitch;
      const threshold = wing.letter === "A" && i === 0;
      const landing = wing.letter === "E" || wing.letter === "F" || threshold;
      box(
        middle,
        -d / 2,
        w + 0.18,
        landing ? d : d + 0.38,
        y - 0.16,
        landing ? y : y + 0.23,
        concrete,
      );
      box(middle, -0.09, w + 0.12, 0.2, y + 0.23, y + 0.81);
      for (const edge of wing.bays) box(edge, -0.16, 0.33, 0.32, y, top);
      for (let j = 1; j < wing.bays.length; j++) {
        const a = wing.bays[j - 1]!,
          b = wing.bays[j]!;
        const mid = (a + b) / 2;
        box(mid, -d, b - a - 0.55, 0.12, y + 0.9, top - 0.53, glass);
        box(mid, -d - 0.061, 0.1, 0.1, y + 0.9, top - 0.53, steel);
        box(mid, -3.16, Math.min(b - a - 0.6, 2.3), 0.08, y + 0.38, top - 0.85, glass);
      }
    }
    const high = level(wing.n);
    const deckLeft = wing.letter === "E" ? 10 : left;
    const deckCenter = (deckLeft + right) / 2;
    const deckWidth = right - deckLeft;
    box(
      deckCenter,
      -d / 2,
      deckWidth + 0.34,
      d + 0.39,
      high - 0.22,
      high,
      wing.climb === undefined ? "#ab7062" : roof,
    );
    const parapet = wing.letter === "D" ? 1.72 : wing.letter === "E" ? 0.61 : 0.39;
    for (const z of [-d, -0.06]) box(deckCenter, z, deckWidth, 0.2, high, high + parapet);
    for (const x of [deckLeft, right]) box(x, -d / 2, 0.2, d, high, high + parapet);
    if (wing.letter === "E") {
      const y = level(5);
      box((left + deckLeft) / 2, -d / 2, deckLeft - left, d, high - 0.32, high - 0.1, roof);
      box(0.75, 2.66, 24.5, 5.33, y - 0.27, y, concrete);
      box(0.75, 5.22, 24.5, 0.16, y, y + 0.57);
    }
    if (wing.climb !== undefined) {
      const a = wing.bays[wing.climb]!,
        b = wing.bays[wing.climb + 1]!;
      box((a + b) / 2, (-d - 3.16) / 2, b - a + 0.2, d - 3.16 + 0.67, high, high + 3.13);
    }
  }

  function bridge(axes: Frame, length: number, width: number, y: number, enclosed = false) {
    const { box } = at(axes);
    box(0, length / 2, width, length, y - 0.42, y, concrete);
    for (const sign of [-1, 1]) {
      const x = sign * (width / 2 - 0.1);
      box(x, length / 2, 0.2, length, y, y + (enclosed ? 1.23 : 0.6));
      if (enclosed) {
        box(x, length / 2, 0.11, length, y + 1.23, y + 3.24, glass);
        const count = Math.ceil(length / 2.2);
        for (let j = 1; j < count; j++)
          box(x, (j * length) / count, 0.21, 0.14, y + 1.23, y + 3.24, steel);
      }
    }
    if (enclosed) box(0, length / 2, width + 0.25, length + 0.35, y + 3.24, y + pitch);
  }
  const diagonal = frame(north, -23.5, -36, Math.atan2(20, 18.5));
  for (let i = 0; i < 4; i++) {
    if (i === 3) bridge(diagonal, Math.hypot(20, 18.5), 3.32, level(i), true);
    bridge(frame(north, 51.5, -7.58, -Math.PI / 2), 8.5, 3.16, level(i));
    bridge(frame(north, 41.435, -36), 3, 3.13, level(i));
  }
  bridge(frame(north, -1.11, -6), 7.46, 3.26, level(3));
  for (const r of [...gateStairs, ...innerStairs]) {
    for (let j = 0; j < r.count; j++)
      at(r.at).box(
        0,
        -(j + 0.5) * r.run,
        r.width,
        r.run,
        plaza - 0.11,
        r.low + ((j + 1) * (r.high - r.low)) / r.count,
        concrete,
      );
  }
  at(pier).column(0, 0, 3.64, 3.64, level(1), level(4) + 1.91);
  gateStairs.forEach(({ at: base, width, count, run, low, high }) => {
    at(base).box(width / 2, (-run * count) / 2, 0.13, run * count, low, (low + high) / 2 + 0.94);
  });
  at(gateFrame).box(-5.02, -4.066, 14.16, 0.22, plaza, level(1), stone);
  const inner = at(north);
  const { left, right, length, outer } = exposedPlan;
  const mid = (left + right) / 2,
    run = length / 10;
  inner.box(mid, -36 + length / 2, 0.12, length, plaza, level(5) + 0.99, stone);
  for (let i = 1; i < 5; i++) {
    const half = level(i) + pitch / 2;
    inner.box(mid, (outer - 36 + length) / 2, right - left, outer + 36 - length, half - 0.21, half);
    inner.box(mid, outer - 0.07, right - left, 0.14, half, half + 1.1);
    for (const side of [-1, 1]) {
      const x = side < 0 ? left + 0.0725 : right - 0.0725;
      const centre = half + side * pitch * 0.25;
      part(
        cube,
        north,
        x,
        -36 + length / 2,
        0.145,
        length,
        centre - 0.236,
        centre + 1.105,
        plaster,
        0,
        structure,
        0,
        (-side * pitch) / 2,
      );
      if (i > 1 || side < 0)
        inner.box(
          x,
          (outer - 36 + length) / 2,
          0.145,
          outer + 36 - length,
          half - 0.226,
          half + 1.105,
        );
    }
    for (let k = 0; k < 10; k++) {
      const z = -36 + (k + 0.5) * run,
        dy = ((k + 1) * pitch) / 20;
      const y = level(i) + dy;
      inner.box((left + mid) / 2, z, mid - left, run, y - 0.43, y, concrete);
      inner.box(
        (mid + right) / 2,
        z,
        right - mid,
        run,
        level(i + 1) - dy - 0.24,
        level(i + 1) - dy + 0.192,
        concrete,
      );
    }
  }
  inner.box(
    (right - 9.63) / 2,
    (outer - 32.76) / 2,
    -9.63 - right,
    outer + 32.76,
    level(1) + 1.71,
    level(1) + 1.92,
  );
  const { x, width, low, end, front, slope } = northApron;
  inner.box(x, (end + front) / 2, width, front - end, low - 0.21, low, concrete);
  part(
    cube,
    north,
    x,
    slope.z,
    width,
    slope.length,
    slope.y - slope.depth / 2,
    slope.y + slope.depth / 2,
    concrete,
    0,
    structure,
    slope.tilt,
  );
  for (let i = 0; i < 3; i++)
    inner.box(x, front + (i + 0.5) * 0.36, width, 0.36, low - 0.26, low + (i + 1) * 0.14, concrete);
  inner.box(35.2, -25.25, 9.28, 15.55, -0.6, level(4), plaster);
  for (let i = 0; i <= 4; i++)
    inner.box(36.9, -25.25, 12.67, 15.68, level(i) - 0.22, level(i), concrete);
  for (const z of [-32.86, -27.78, -22.68, -17.7])
    inner.column(42.85, z, 0.35, 0.35, plaza, level(4));
  inner.column(9.32, -5.85, 6.86, 6.86, plaza - 0.15, plaza + 3.81);
  inner.column(9.32, -5.85, 7.02, 7.02, plaza + 3.81, plaza + 3.99, concrete);

  const court = at(west);
  court.ground(-20.65, 26.5, 40.7, 35, -0.2, 0.035, "#aaa69e");
  for (const { shape, color } of courtStone()) part(shape, fan, 0, 0, 1, 1, -0.5, 0.5, color, 0);
  court.box(7.25, 0, 28.9, 13.7, -0.36, plaza, concrete);
  const gate = at(gateFrame);
  for (const x of [-3.25, 3.25]) gate.box(x, 0, 0.72, 1.05, plaza, plaza + 4.61);
  gate.box(0, 0, 7.28, 1.08, plaza + 3.78, plaza + 4.83);
  for (const [x, z, r, h] of [
    [1.56, -0.7, 2.85, 3.68],
    [2.36, 1.57, 2.17, 2.97],
  ] as const)
    part(
      rock,
      { x: 454.97, z: 372.94, yaw: -0.12 },
      x,
      z,
      r * 1.45,
      r * 1.7,
      level(1),
      level(1) + h,
      stone,
      0.5,
    );

  const annex = at(centreFront);
  annex.box(0, -4.95, 13, 9.9, -0.18, level(2), plaster);
  annex.box(0, -4.95, 13.28, 10.22, level(2), level(2) + 0.22, "#ae786a");
  annex.box(-1.915, 1.09, 8.51, 2.21, level(1) - 0.29, level(1), plaster);
  const turn = plaza + pitch / 2;
  annex.box(7.74, 0.91, 3.24, 2.58, turn - 0.11, turn);
  for (let j = 0; j < 12; j++) {
    annex.box(
      8.16,
      5.86 - (j + 0.5) * 0.305,
      2.4,
      0.305,
      plaza,
      plaza + ((j + 1) * pitch) / 24,
      concrete,
    );
    annex.box(
      6.12 - (j + 0.5) * 0.315,
      1.13,
      0.315,
      2.15,
      turn + (j * pitch) / 24 - 0.04,
      turn + ((j + 1) * pitch) / 24,
      concrete,
    );
  }

  // The low title and arcade face west. The high curved wall faces the sea.
  for (const z of [10, 16.2, 23.65, 29.62, 35.82, 41.85]) {
    court.column(-5.81, z, 0.686, 0.686, -0.12, 4.52);
    court.column(-5.81, z, 1.04, 1.04, 0, 0.29, concrete);
  }
  court.box(-3.62, 25.51, 7.45, 36.62, 4.46, 5.24, concrete);
  court.box(-7.02, 25.51, 0.696, 36.62, 4.45, 6.503);
  court.box(-4.52, 25.54, 5.9, 37.39, 11.62, 12.35);
  for (let j = 0; j < 23; j++) {
    const z = 8.08 + j * 1.58;
    const t = (z - 26.08) * 0.069;
    const x = -2.5 * Math.cos(t),
      yaw = -Math.PI / 2 - Math.atan(0.1725 * Math.sin(t));
    court.box(x, z, 1.64, 0.19, 6.33, 12.64, glass, yaw);
    court.box(x - 0.09, z, 1.68, 0.49, 12.64, 18.76 + 0.52 * Math.cos(z * 0.112), plaster, yaw);
    court.box(x - 0.195, z, 0.088, 0.19, 6.25, 12.8, steel, yaw);
  }

  const drive = 26.08 + artsPassage.u;
  const northWall = drive - artsPassage.width / 2;
  const southWall = drive + artsPassage.width / 2;
  const canopyZ = 26.08 + artsCanopy;
  const canopyWidth = 4.56;
  function lowerWall(z: number, doors: readonly (readonly [center: number, width: number])[]) {
    let start = 0;
    for (const [x, width] of doors) {
      const edge = x - width / 2;
      court.box((start + edge) / 2, z, edge - start, 0.2, 0.086, plaza);
      court.box(x, z, width, 0.2, 2.58, plaza);
      start = x + width / 2;
    }
    court.box((start + 39.8) / 2, z, 39.8 - start, 0.2, 0.086, plaza);
  }
  lowerWall(northWall - 0.1, [[6.2, 1.74]]);
  lowerWall(southWall + 0.1, [
    [5.3, 3.32],
    [23, 3.52],
  ]);
  court.box(19.85, (6.87 + northWall) / 2, 39.7, northWall - 6.87, plaza, level(3) - 0.09);
  court.box(19.86, drive, 39.8, artsPassage.width + 0.22, artsPassage.height, level(2), concrete);
  court.ground(19.9, drive, 39.8, artsPassage.width, -0.2, 0.06, "#bcb8ae");
  court.ground(19.9, (southWall + 43.1) / 2, 39.8, 43.1 - southWall, -0.2, 0.086, "#7b807e");
  for (const [from, to] of [
    [southWall, canopyZ - canopyWidth / 2],
    [canopyZ + canopyWidth / 2, 43.1],
  ] as const)
    court.box(39.75, (from + to) / 2, 0.18, to - from, 0.086, plaza);
  court.box(39.75, canopyZ, 0.18, canopyWidth, artsPassage.height, plaza);
  court.box(19.86, 41.7, 39.8, 3.98, plaza, level(2) - 0.21, glass);
  court.box(19.86, 41.7, 39.8, 4.86, level(2) - 0.22, level(2), roof);
  court.box(13.94, 19.76, 28.1, 31.58, level(3) - 0.22, level(3), roof);
  court.column(14, 21.42, 36.7, 29.3, 16.81, 18.21, concrete, 0.692);
  court.column(14, 21.42, 37.06, 29.56, 18.11, 18.31, roof, 0.692);
  court.column(
    hallVent.x,
    hallVent.z,
    2 * hallVent.r,
    2 * hallVent.r,
    level(3),
    hallVent.top,
    "#a45946",
  );
  court.column(
    hallOval.x,
    hallOval.z,
    2 * hallOval.rx,
    2 * hallOval.rz,
    level(3),
    hallOval.top,
    plaster,
    hallOval.angle,
  );

  const porch = at(artsCourt);
  porch.box(artsCanopy, -41.45, 5.26, 3.18, 3.681, 4.16);
  porch.column(artsCanopy, -43.04, 5.36, 5.36, 3.681, 4.24, concrete);
  for (const sign of [-1, 1])
    porch.column(artsCanopy + sign * 2.19, -43.04, 0.314, 0.314, 0.005, 3.68);

  const eastBranch = [frame(west, 39.8, drive), ...artsWalk.slice(1, 4)];
  for (let i = 1; i < eastBranch.length; i++) {
    const a = eastBranch[i - 1]!,
      b = eastBranch[i]!;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    at({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: Math.atan2(dx, dz) }).ground(
      0,
      0,
      artsPassage.width,
      Math.hypot(dx, dz),
      -0.2,
      0.06,
      "#bcb8ae",
    );
  }

  const sea = at(artsFront);
  const bow = (x: number) => 1.19 + 0.062 * x + 1.53 * Math.cos((x + 10) * 0.125);
  for (let j = 0; j < 34; j++) {
    const x = -20.9 + 1.26 * j,
      curved = j < 23;
    const z = curved ? bow(x) : 0.092 * x;
    const yaw = curved ? Math.atan(0.19125 * Math.sin((x + 10) * 0.125) - 0.062) : -0.092;
    const high = curved ? 20.3 + 0.041 * (7 - x) - 0.007 * Math.max(0, x - 1) ** 2 : 16.96;
    sea.box(x, z - 0.48, 1.29, 0.94, 0, high, glass, yaw);
    for (const y of [0, 3.52, 7.04, 12.75]) {
      sea.box(x, z + 0.13, 1.31, 0.54, y, y + 1.07, plaster, yaw);
      sea.box(x, z + 0.14, 0.072, 0.11, y + 1.07, y + 3, steel, yaw);
    }
    sea.box(x, z - 0.14, 1.31, 1.24, curved ? 13.65 : 16.27, high, plaster, yaw);
    sea.box(x, z - 0.14, 1.33, 1.31, high, high + 0.081, concrete, yaw);
  }
  for (const x of [-20.05, -15.69]) sea.box(x, bow(x) - 0.91, 2.73, 3.37, 0, 20.28);
  sea.box(3.74, -1.5, 3.41, 3.74, 17.29, 21.47);
  for (const [x, z, r, y] of [
    [-7.86, 2.87, 0.49, 13.74],
    [6.95, 1.82, 0.37, 13.68],
    [16.53, 1.82, 0.48, 16.71],
  ] as const)
    sea.column(x, z, 2 * r, 2 * r, 0, y);
  for (const [i, y] of [6.09, 8.83, 13.67].entries()) {
    const w = i === 2 ? 26.55 : 28.2;
    sea.box(7.98, 1.31, w, 5.12, y - 0.28, y + 0.28);
    sea.box(7.98, 3.72, w, 0.32, y + 0.28, y + 0.6, concrete);
    sea.box(7.98, 3.71, w, 0.055, y + 1.06, y + 1.12, steel);
  }

  const paint = new T.MeshLambertMaterial();
  const color = new T.Color();
  const inks = new Map<T.InstancedMesh, T.InstancedBufferAttribute>();
  function bake(batches: typeof structure, castShadow: boolean) {
    return [...batches].map(([geometry, pieces]) => {
      const mesh = new T.InstancedMesh(geometry, clay, pieces.length);
      for (const [i, p] of pieces.entries()) {
        mesh.setMatrixAt(i, p.matrix);
        mesh.setColorAt(i, color.set(p.color));
      }
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      inks.set(mesh, mesh.instanceColor!);
      mesh.instanceColor = null;
      mesh.computeBoundingBox();
      mesh.computeBoundingSphere();
      group.add(mesh);
      return mesh;
    });
  }
  const pickables = bake(structure, true);
  const ground = bake(paving, false);
  const height = Math.max(...pickables.map((piece) => piece.boundingBox!.max.y));
  const signs = new T.Group();
  group.add(signs);
  let tone: T.Material | undefined;
  function show(color: boolean, material: T.Material) {
    const nextTone = color ? paint : material;
    if (tone === nextTone) return;
    tone = nextTone;
    if (color && !signs.children.length && typeof document !== "undefined") {
      const titles = [
        sign(gateFrame, 0, 0.55, plaza + 4.114, 4.71, 0.559, "厦门大学艺术学院"),
        sign(gateFrame, 0, 0.55, plaza + 4.532, 5.18, 0.268, "ART COLLEGE OF XIAMEN UNIVERSITY"),
        sign(
          diagonal,
          -1.685,
          8.94,
          level(3) + 0.81,
          17.1,
          1.03,
          "厦 门 大 学 艺 术 教 育 学 院",
          -Math.PI / 2,
        ),
        sign(west, -7.38, 27.45, 5.57, 15.69, 1.621, "厦 门 大 学 艺 术 学 院", -Math.PI / 2),
        sign(artsFront, -6.44, bow(-6.44) + 0.53, 18.28, 15.3, 2.23, "厦门大学艺术学院"),
      ];
      for (const title of titles) if (title) signs.add(title);
    }
    signs.visible = color;
    for (const mesh of pickables) mesh.material = nextTone;
    for (const mesh of ground) mesh.material = color ? paint : clay;
    for (const [mesh, ink] of inks) mesh.instanceColor = color ? ink : null;
  }
  return { group, pickables, height, show };
}

function sign(
  axes: Frame,
  x: number,
  z: number,
  y: number,
  width: number,
  height: number,
  title: string,
  yaw = 0,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 80;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.font = '600 68px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#57534e";
  ctx.fillText(title, 256, 42, 507);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshLambertMaterial({ map: texture, alphaTest: 0.4 }),
  );
  const p = frame(axes, x, z, yaw);
  mesh.position.set(p.x, y, p.z);
  mesh.rotation.y = p.yaw;
  return mesh;
}
