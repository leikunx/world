import { BoxGeometry, IcosahedronGeometry, BufferGeometry, Float32BufferAttribute } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { WallPen, Elevation } from "./wall-geometry";
import { distantShapes } from "./detail-shapes";
import { streetBank, residenceLines, type EdgeKind, type ResidenceEdge } from "./residence-lines";

// One instanced bay, centred on its sill. Keep a readable pair of rails
// when individual pickets no longer cover a pixel.
function grille(n: number, light: boolean, stone = false) {
  const bars = [0.12, 0.9].map((y) =>
    new BoxGeometry(1, stone ? 0.12 : 0.04, stone ? 0.18 : 0.056).translate(0, y, 0),
  );
  const far = mergeGeometries(bars);
  if (!light) bars.push(new BoxGeometry(1, 0.026, 0.046).translate(0, 0.78, 0));
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n - 0.5;
    bars.push(
      new BoxGeometry(stone ? 0.033 : 0.01, light ? 0.8 : 1, stone ? 0.125 : 0.032).translate(
        x,
        0.5,
        0,
      ),
    );
  }
  const bay = mergeGeometries(bars);
  distantShapes.set(bay, far);
  return bay;
}
const boss = new IcosahedronGeometry(1, 1);
const pickets = grille(17, false);
const rail = grille(13, true);
const balustrade = grille(9, true, true);
const iron = "#303d3b";
const granite = "#adb09f";
const coping = "#e1dacc";

// The Guoguang street has a course of real diamond-shaped openings.
// Two crossed strips per cell give both faces the same depth and silhouette.
function screen() {
  const pieces: BoxGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    for (const sign of [-1, 1])
      pieces.push(
        new BoxGeometry(Math.hypot(1, 1 / 6), 0.028, 0.18)
          .rotateZ(sign * Math.atan(6))
          .translate((i + 0.5) / 6 - 0.5, 0.5, 0),
      );
  }
  const lattice = mergeGeometries(pieces);
  distantShapes.set(lattice, new BoxGeometry(1, 1, 0.18).translate(0, 0.5, 0));
  return lattice;
}
const lattice = screen();

// Stagger the joints on both faces of the stone banks. Only the outer
// 25 mm project from the continuous load-bearing core.
function courses() {
  const pieces: BoxGeometry[] = [];
  for (let j = 0; j < 4; j++) {
    const offset = j % 2 ? 0.5 : 0;
    for (let i = 0; i < 4 + offset; i++) {
      const a = Math.max(0, (i - offset) / 4),
        b = Math.min(1, (i + 1 - offset) / 4);
      pieces.push(
        new BoxGeometry(b - a - 0.006, 0.233, 0.65 + ((j + i) % 3) * 0.006).translate(
          (a + b - 1) / 2,
          (j + 0.5) / 4,
          0,
        ),
      );
    }
  }
  const blocks = mergeGeometries(pieces);
  distantShapes.set(blocks, new BoxGeometry(1, 1, 0.65).translate(0, 0.5, 0));
  return blocks;
}
const ashlar = courses();

// The uphill face above the bend has diagonal stone joints. Clip only
// the outer half-stones. Reuse a two-course panel on the whole slope.
function diagonalCourses() {
  const vertices: number[] = [];
  for (let j = 0; j <= 4; j++) {
    for (let i = (j + 1) % 2; i <= 8; i += 2) {
      const face = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]
        .map(([a, b]) => [(i + a! * 0.96) / 8 - 0.5, (j + b! * 0.96) / 4] as const)
        .filter(([x, y]) => Math.abs(x) <= 0.5 && y >= 0 && y <= 1);
      const half = 0.331 + 0.004 * ((i + j * 2) % 3);
      for (const side of [1, -1]) {
        const depth = side * half;
        for (let k = 2; k < face.length; k++)
          vertices.push(...face[0]!, depth, ...face[k - 1]!, depth, ...face[k]!, depth);
        // Shallow beveled joints expose the darker continuous mortar core.
        for (let k = 0; k < face.length; k++) {
          const a = face[k]!,
            b = face[(k + 1) % face.length]!;
          vertices.push(
            ...a,
            depth,
            ...a,
            side * 0.3,
            ...b,
            depth,
            ...a,
            side * 0.3,
            ...b,
            side * 0.3,
            ...b,
            depth,
          );
        }
        face.reverse();
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  distantShapes.set(geometry, new BoxGeometry(1, 1, 0.66).translate(0, 0.5, 0));
  return geometry;
}
const diagonal = diagonalCourses();

// A double leaf with an arched top, central meeting stiles and brass boss.
function leaves(c: WallPen, w: number) {
  const span = w / 2 - 0.27;
  for (const side of [-1, 1]) {
    const u = side * (span / 2 + 0.035);
    for (const y of [0.19, 0.43, 1.64]) c.box(u, y, 0, span, 0.066, 0.08, iron);
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const h = 1.83 + 0.44 * Math.cos(t * Math.PI * 0.5) ** 2;
      const x = side * (0.035 + span * t);
      c.box(x, (0.12 + h) / 2, 0, i % 8 ? 0.029 : 0.062, h - 0.12, 0.051, iron);
      if (i) {
        const dh = h - (1.83 + 0.44 * Math.cos((t - 1 / 16) * Math.PI * 0.5) ** 2);
        c.box(
          x - (side * span) / 32,
          h - dh / 2,
          0,
          Math.hypot(span / 16, dh) + 0.014,
          0.07,
          0.09,
          iron,
          0,
          side * Math.atan2(dh, span / 16),
        );
      }
    }
    c.add(boss, side * 0.15, 1.06, 0, 0.157, 0.26, 0.079, "#ad8742");
  }
}

type Post = { bend: boolean; x: number; z: number; yaw: number; top: number; kind: EdgeKind };
const rise: Record<EdgeKind, number> = {
  gate: 0,
  iron: 0.32,
  brick: 1.75,
  pierced: 1.44,
  ledge: 0.87,
  rail: 0.23,
  bank: 2.42,
  rock: 1.6,
  stoneRail: 1.77,
  lime: 1.94,
  garden: 0.21,
};

const extension: Record<EdgeKind, number> = {
  gate: 2.38,
  iron: 1.7,
  pierced: 0.55,
  brick: 0.18,
  rail: 0.77,
  bank: 1.1,
  rock: 0.11,
  stoneRail: 0.84,
  ledge: 1.1,
  lime: 0.16,
  garden: 1.06,
};
export function residenceWalls(
  c: WallPen,
  terrainHeight: Elevation,
  lines: ResidenceEdge[] = residenceLines,
) {
  const base = c.base;
  const joints = new Map<string, Post>();
  for (const [name, kind, path] of lines) {
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1]!,
        [u, v] = path[i]!;
      const length = Math.hypot(u - x, v - z);
      const yaw = Math.atan2(z - v, u - x);
      c.place((x + u) / 2, (z + v) / 2, yaw);
      const at = (s: number, off = 0) => {
        const p = c.project(s, off);
        return terrainHeight(p.x, p.z);
      };
      const bank = kind === "bank" || kind === "rock" || kind === "stoneRail",
        gate = kind === "gate";
      const depth = bank ? 0.61 : kind === "rail" || kind === "garden" ? 0.23 : 0.3;
      const panel = (a: number, b: number) => {
        const mid = (a + b) / 2,
          w = b - a;
        const left = at(a),
          center = at(mid),
          right = at(b);
        const low = Math.min(left, center, right),
          high = Math.max(left, center, right);
        if (!gate && high - low > 0.34 && w > 1.35) {
          panel(a, mid);
          panel(mid, b);
          return;
        }
        c.base = high;
        // The street photos show a deeper cut below Shijing than the
        // smoothed terrain resolves. Follow the slope, tapering at the bend.
        const slope = bank ? Math.max(at(mid, -4), at(mid, 4)) - high : 0;
        const steep = name === "石井路堑" || name === "南光路堑";
        const lower =
          name === "海滨北坡" ||
          name === "海滨中坡" ||
          name === "海滨东区南坡" ||
          name === "海滨东区二十四号";
        const paleRail = kind === "stoneRail" || name === "石井路堑";
        const bend = name === streetBank;
        const east = c.project(mid, 0).x;
        const h = bend
          ? Math.min(
              3.78,
              1.09 + Math.max(0, 1055 - east) * 0.19,
              1.78 + Math.max(0, east - 993) * 0.22,
            )
          : bank
            ? steep
              ? 1.05 + 2.25 * Math.min(1, Math.max(0, (c.project(mid, 0).x + 357) / 37))
              : lower
                ? Math.min(1.46, 0.76 + Math.max(0, slope))
                : Math.min(2.84, (name === "海滨路" ? 2.04 : 1.38) + Math.max(0, slope))
            : rise[kind];
        const top = high + h + extension[kind];
        c.solid(mid, 0, w + 0.045, bank ? 0.735 : gate ? 0.51 : 0.42, top - low, true);
        for (const end of [a, b]) {
          const p = c.project(end, 0);
          const key = Math.round(p.x * 1000) + "/" + Math.round(p.z * 1000);
          const prev = joints.get(key);
          if (!prev || gate || (prev.kind !== "gate" && top > prev.top))
            joints.set(key, { ...p, yaw, top, kind, bend });
        }
        const foot = low - high - 0.21;
        if (gate) {
          c.support(mid, (foot + 0.1) / 2, 0, w, 0.1 - foot, 0.39, granite);
          leaves(c, w);
          return;
        }
        c.support(
          mid,
          (foot + h) / 2,
          0,
          w + 0.025,
          h - foot,
          depth,
          bank || kind === "brick" || kind === "pierced"
            ? "#726c60"
            : kind === "iron"
              ? "#938f80"
              : kind === "lime"
                ? "#f3efe7"
                : "#b8a990",
        );
        if (bank || kind === "brick" || kind === "pierced") {
          const rows = Math.ceil((h - foot) / 1.1);
          for (let j = 0; j < rows; j++)
            c.add(
              bend ? diagonal : ashlar,
              mid,
              foot + (j * (h - foot)) / rows,
              0,
              w,
              (h - foot) / rows,
              depth / 0.61,
              (bend ? ["#988774", "#a59079", "#978673"] : ["#ac9e87", "#b8a88e", "#b1a18b"])[
                (i + j) % 3
              ]!,
            );
        }
        const cap = kind === "brick" ? "#944c39" : coping;
        c.box(mid, h + 0.026, 0, w + 0.016, 0.108, depth + 0.095, cap);
        if (kind === "iron") c.add(pickets, mid, h + 0.064, 0, w, 1.58, 1, iron);
        else if (kind === "garden") c.add(pickets, mid, h + 0.02, 0, w, 1.03, 1, iron);
        else if (kind === "pierced") {
          c.add(lattice, mid, h + 0.064, 0, w, 0.406, 1, "#b7ad95");
          c.box(mid, h + 0.493, 0, w, 0.102, 0.4, "#83786a");
        } else if (kind === "rail") {
          c.box(mid, h + 0.681, 0, w, 0.16, 0.225, coping);
        } else if (paleRail) {
          c.add(balustrade, mid, h + 0.005, 0, w, extension[kind], 1, "#e2dfd0");
        } else if (kind !== "brick" && kind !== "lime" && kind !== "rock")
          c.add(rail, mid, h + 0.005, 0, w, 1.1, 1, bend ? "#b89551" : bank ? "#b7bcb7" : iron);
      };
      const n = gate ? 1 : Math.ceil(length / (bank ? 2.72 : 3.2));
      for (let j = 0; j < n; j++) panel(length * (j / n - 0.5), length * ((j + 1) / n - 0.5));
    }
  }
  for (const { x, z, yaw, top, kind, bend } of joints.values()) {
    if (kind === "rock") continue;
    const post = kind === "garden" || kind === "iron" || kind === "bank" || kind === "ledge";
    const size = post
      ? 0.078
      : kind === "gate"
        ? 0.495
        : kind === "rail" || kind === "stoneRail"
          ? 0.24
          : 0.416;
    const color = bend
      ? "#b89551"
      : kind === "brick"
        ? "#944c39"
        : kind === "bank"
          ? "#b7bcb7"
          : post
            ? iron
            : granite;
    c.place(x, z, yaw);
    c.base = top;
    const length = top - terrainHeight(x, z) + 0.22;
    c.support(0, -length / 2, 0, size, length, size, color);
    if (!post) {
      c.box(0, 0.025, 0, size + 0.084, 0.108, size + 0.084, kind === "brick" ? color : coping);
      if (kind === "gate") c.box(0, 0.124, 0, size - 0.025, 0.105, size - 0.025, granite);
    }
  }
  if (lines === residenceLines) {
    // A pair of square stone posts with milk glass globes frames the
    // north lane. Preserve the break between the two open railings.
    for (const [x, z] of [
      [-210, -75.2],
      [-202.25, -76.4],
      [-300.9, -86.76],
      [-271.5, -91.2],
    ] as const) {
      c.place(x, z);
      c.base = terrainHeight(x, z);
      c.support(0, 1.05, 0, 0.46, 2.36, 0.46, granite);
      c.box(0, 2.23, 0, 0.55, 0.12, 0.55, coping);
      c.box(0, 2.34, 0, 0.18, 0.14, 0.18, iron);
      c.add(boss, 0, 2.56, 0, 0.21, 0.21, 0.21, "#f6eccb");
    }
  }
  c.base = base;
  c.place();
}
