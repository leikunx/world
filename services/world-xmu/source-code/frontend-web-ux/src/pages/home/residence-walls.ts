import { drape } from "./wall-vines";
import { greenMesh, terraceCoping } from "./haibin-terraces";
import {
  ConeGeometry,
  TorusGeometry,
  BoxGeometry,
  IcosahedronGeometry,
  BufferGeometry,
  Float32BufferAttribute,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { WallPen, Elevation } from "./wall-geometry";
import type { Game } from "./game";
import { distantShapes } from "./detail-shapes";
import {
  dananHinges,
  furongGate,
  streetBank,
  residenceLines,
  type EdgeKind,
  type ResidenceEdge,
} from "./residence-lines";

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
// Fold the inverted U-shaped rails into one reusable bay. Its sill
// and low tie remain visible when the individual tubes are subpixel.
function hoopBay() {
  const ties = [0.13, 0.65].map((y) => new BoxGeometry(1, 0.04, 0.045).translate(0, y, 0));
  const far = mergeGeometries(ties);
  const bars: BufferGeometry[] = [...ties];
  for (let i = 0; i < 10; i++) {
    const x = (i + 0.5) / 10 - 0.5;
    for (const side of [-1, 1])
      bars.push(new BoxGeometry(0.01, 0.82, 0.032).translate(x + side * 0.039, 0.41, 0));
    bars.push(new TorusGeometry(0.039, 0.005, 4, 8, Math.PI).scale(1, 3, 3).translate(x, 0.82, 0));
  }
  const bay = mergeGeometries(bars);
  distantShapes.set(bay, far);
  return bay;
}
const hoops = hoopBay();
const boss = new IcosahedronGeometry(1, 1);
const pickets = grille(17, false);
const rail = grille(13, true);
const balustrade = grille(9, true, true);
const iron = "#303d3b";
const brass = "#be9651";
const leafTip = new ConeGeometry(1, 1, 4);
// Brass tips over the black fence of the first two Haibin courts. Reuse a
// single panel and let the long tie carry its colour at small screen sizes.
const trim = mergeGeometries([
  new BoxGeometry(1, 0.019, 0.052).translate(0, 1.29, 0),
  ...Array.from({ length: 17 }, (_, i) =>
    leafTip
      .clone()
      .scale(0.016, 0.115, 0.043)
      .translate((i - 8) / 17, 1.63, 0),
  ),
]);
distantShapes.set(trim, new BoxGeometry(1, 0.029, 0.045).translate(0, 1.29, 0));
const granite = "#adb09f";
const coping = "#e1dacc";

// Carved openings along the wall opposite Guoguang. Form the two
// nested lozenges at a representative panel width, then normalise the
// complete panel once so it fits the small changes in bay spacing.
function screen() {
  const pieces: BoxGeometry[] = [];
  const width = 2.86,
    height = 0.406,
    dx = width / 4;
  const member = (x: number, y: number, u: number, v: number) =>
    pieces.push(
      new BoxGeometry(Math.hypot(u - x, v - y) + 0.009, 0.034, 0.16)
        .rotateZ(Math.atan2(v - y, u - x))
        .translate((x + u) / 2, (y + v) / 2, 0),
    );
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * dx;
    for (const side of [-1, 1]) {
      for (const up of [0, 1]) {
        member(x + (side * dx) / 2, height / 2, x, up * height);
        member(x + side * dx * 0.27, height / 2, x, (0.23 + up * 0.54) * height);
      }
    }
    member(x, 0, x, height * 0.23);
    member(x, height * 0.77, x, height);
    if (i) member(x - dx / 2, 0, x - dx / 2, height);
  }
  const lattice = mergeGeometries(pieces).scale(1 / width, 1 / height, 1);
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
export const ashlar = courses();

// The uphill face above the bend has diagonal stone joints. Clip only
// the outer half-stones. Reuse a two-course panel on the whole slope.
function diagonalCourses(rough = false) {
  const vertices: number[] = [];
  for (let j = 0; j <= 4; j++) {
    for (let i = (j + 1) % 2; i <= 8; i += 2) {
      const face = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]
        .map(([a, b]) => {
          // Keep a shared vertex offset on neighbouring stones. The
          // hand-set east terraces have staggered joints, with straight
          // cut edges at the returns and along the top course.
          const u = i + a!,
            v = j + b!;
          const dx = rough && u > 0 && u < 8 ? Math.sin(u * 7.9 + v * 5.2) * 0.245 : 0;
          const dy = rough && v > 0 && v < 4 ? Math.cos(v * 9.4 + u * 3.9) * 0.236 : 0;
          return [(u + dx - a! * 0.04) / 8 - 0.5, (v + dy - b! * 0.04) / 4] as const;
        })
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
export const diagonal = diagonalCourses();
const fieldstone = diagonalCourses(true);

// A double leaf with an arched top, central meeting stiles and brass boss.
function leaves(c: WallPen, w: number, ornate: boolean, narrowPosts = false) {
  const span = w / 2 - (narrowPosts ? 0.088 : 0.27);
  for (const side of [-1, 1]) {
    const u = side * (span / 2 + 0.035);
    for (const y of [0.19, 0.43, 1.64]) c.box(u, y, 0, span, 0.066, 0.08, iron);
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const h = 1.83 + 0.44 * Math.cos(t * Math.PI * 0.5) ** 2;
      const x = side * (0.035 + span * t);
      c.box(x, (0.12 + h) / 2, 0, i % 8 ? 0.029 : 0.062, h - 0.12, 0.051, iron);
      if (ornate) c.add(leafTip, x, h + 0.068, 0, 0.043, 0.136, 0.043, brass);
      if (i) {
        const dh = h - (1.83 + 0.44 * Math.cos((t - 1 / 16) * Math.PI * 0.5) ** 2);
        const u = x - (side * span) / 32,
          y = h - dh / 2;
        const run = Math.hypot(span / 16, dh) + 0.014;
        const angle = side * Math.atan2(dh, span / 16);
        if (ornate) c.box(u, y - 0.173, 0, run, 0.036, 0.063, brass, 0, angle);
        c.box(u, y, 0, run, 0.07, 0.09, iron, 0, angle);
      }
    }
    c.add(boss, side * 0.15, 1.06, 0, 0.157, 0.26, 0.079, "#ad8742");
  }
}

// The silver folding screen is recessed from the adjoining black rails.
// The crossed links sit on two different planes behind the curved heads.
const foldTop = new TorusGeometry(0.5, 0.043, 4, 10, Math.PI);
function foldingScreen(c: WallPen, width: number) {
  const count = 12,
    pitch = (width - 0.48) / count;
  const alloy = "#bbbfb8",
    dark = "#676d68";

  for (let i = 0; i < count; i++) {
    const x = (i + 0.5 - count / 2) * pitch;
    c.add(foldTop, x, 1.565, 0, pitch, 0.525, 0.5, alloy);
    for (const s of [-1, 1]) {
      c.box(x + s * (pitch / 2 - 0.018), 0.85, 0, 0.026, 1.438, 0.042, alloy);
      for (const y of [0.51, 1.061])
        c.box(
          x,
          y,
          s * 0.038,
          Math.hypot(0.56, pitch),
          0.042,
          0.048,
          s > 0 ? alloy : dark,
          0,
          s * Math.atan2(0.56, pitch),
        );
    }
    if (i % 2 === 0) c.add(boss, x, 0.164, 0, 0.097, 0.083, 0.069, dark);
  }
  c.box(0, 0.734, 0, 0.77, 1.299, 0.147, "#6f7372");
  c.box(0, 0.81, -0.087, 0.59, 0.92, 0.037, "#979790");
  for (const s of [-1, 1]) c.box(s * 0.19, 0.79, -0.12, 0.11, 0.88, 0.058, "#dedcd0");
}

type ResidencePen = WallPen & { game?: Pick<Game, "obstacles"> };

function markGateLeaf(c: ResidencePen) {
  const obstacle = c.game?.obstacles.at(-1);
  if (obstacle) obstacle.gateLeaf = true;
}

// The two leaves swing back under a fixed iron arch. Draw the arch
// above the centre path without adding a ground obstacle across it.
function dananLeaf(c: ResidencePen, w: number, withArch: boolean) {
  const [[x, z], [u, v]] = dananHinges;
  c.solid(0, 0, w + 0.04, 0.16, 2.31, true);
  markGateLeaf(c);
  c.box(0, 0.99, 0, w, 0.37, 0.08, iron);
  c.box(0, 0.154, 0, w, 0.071, 0.064, iron);
  const leafTop = (i: number) => 1.84 + 0.38 * Math.sin((i / 18) * Math.PI) ** 2;
  for (let i = 0; i <= 9; i++) {
    const h = leafTop(i);
    const a = w * (i / 9 - 0.5);
    c.box(a, 0.06 + h / 2, 0, i % 9 ? 0.024 : 0.067, h - 0.12, 0.061, iron);
    if (i) {
      const dy = h - leafTop(i - 1);
      c.box(
        a - w / 18,
        h - dy / 2,
        0,
        Math.hypot(w / 9, dy) + 0.014,
        0.047,
        0.058,
        iron,
        0,
        Math.atan2(dy, w / 9),
      );
    }
  }
  if (!withArch) return;
  c.place((x + u) / 2, (z + v) / 2, Math.atan2(z - v, u - x));
  const width = Math.hypot(u - x, v - z);
  const crown = (s: number) => 2.23 + 0.61 * (1 - s * s);
  for (let i = 0; i <= 18; i++) {
    const s = i / 9 - 1,
      a = s * width * 0.5,
      h = crown(s);
    c.box(a, h + 0.12, 0, 0.032, 0.24, 0.068, iron);
    if (!i) continue;
    const dy = h - crown(s - 1 / 9);
    for (const y of [0, 0.24])
      c.box(
        a - width / 36,
        h + y - dy / 2,
        0,
        Math.hypot(width / 18, dy) + 0.017,
        0.052,
        0.088,
        iron,
        0,
        Math.atan2(dy, width / 18),
      );
  }
}

function courtSteps(c: WallPen, ground: number) {
  const { lip, width, run, count, rise } = furongGate;
  for (let i = 0; i < count; i++) {
    const top = -i * rise;
    const z = -lip - run * (i + 0.5);
    c.support(0, (top + ground) / 2, z, width, top - ground, run + 0.002, "#94897c");
    c.box(0, top - 0.018, z - run / 2 + 0.024, width - 0.05, 0.039, 0.054, "#e3d9c6");
  }
  c.support(0, ground / 2, -lip / 2, width, -ground, lip + 0.002, "#9f9484");
}

type Post = {
  slender?: boolean;
  color: string | undefined;
  x: number;
  z: number;
  yaw: number;
  top: number;
  kind: EdgeKind;
};
const rise: Record<EdgeKind, number> = {
  gate: 0,
  iron: 0.32,
  hoop: 0.056,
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
  hoop: 0.96,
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
// The smoothed terrain understates several deep cuttings. Estimate
// visible masonry above grade, separately from the railing at its crest.
function bankHeight(name: string, east: number, south: number, uphill: number) {
  if (name === "大南十四号台地") return east < -538 ? 1.36 : 1.04;
  if (name === "凌云六舍西坡") return 1 + Math.min(0.24, Math.max(0, -south - 388) * 0.039);
  if (name === "凌云北路上坡挡墙") return Math.min(1.18, 0.47 + (-south - 399) * 0.038);
  if (name === "大南十五号西墙") return 1.18;
  if (name === "大南十六号草坡")
    return Math.max(0.45, Math.min(1.16, 0.57 + (south + 580) * 0.036));
  if (name === "笃行楼后坡脚") return 0.94;
  if (name === "大南北巷街墙") return 2.21;
  if (name === "海滨新区石座") return Math.min(1.97, 0.36 + Math.max(0, south - 206.4) * 0.31);
  if (name === "海滨五十二号边坡") return Math.min(3.12, 2.86 + uphill);
  if (name === "海滨五十四号边坡") return Math.min(1.85, 1.25 + uphill);
  if (name === "海滨五十五号边坡") return Math.min(2.83, 0.68 + Math.max(0, south - 148.4) * 0.14);
  if (name === "海滨西坡") return Math.min(4.25, 1.54 + Math.max(0, 201 - south) * 0.059 + uphill);
  // The cut opposite the canteen is shallow at its western end. Retain
  // the rise measured across the bank, plus a low stone coping (海滨餐厅/02).
  if (name === "海滨路") return 0.39 + uphill;
  if (name === streetBank)
    return Math.min(
      3.78,
      1.09 + Math.max(0, 1055 - east) * 0.19,
      1.78 + Math.max(0, east - 993) * 0.22,
    );
  if (name === "石井路堑" || name === "南光路堑")
    return 1.05 + 2.25 * Math.min(1, Math.max(0, (east + 357) / 37));
  if (name === "凌云四舍弯道")
    return 1.67 + Math.min(1.09, uphill + Math.max(0, -east - 317) * 0.054);
  if (name === "博后下巷北坡") return 3.41 + Math.min(0.64, uphill);
  if (name === "博后下巷南坡") return 1.62 + Math.min(1.29, Math.max(0, (128 - east) * 0.11));
  if (name === "博后上巷") return 2.05;
  if (name === "芙蓉六舍后坡") return Math.min(2.62, 1.46 + uphill);
  if (name === "芙蓉十三舍西坡") return Math.min(3.2, 1.43 + 1.28 * uphill);
  if (name === "海滨东区六号西坡") return Math.min(2.05, 1.45 + (south - 234) * 0.044);
  if (name === "海滨东区二十三号东坪") return 0.68 + 0.012 * (south - 240);
  if (name === "海滨东区二十九号西坪") return 0.44 + 0.007 * (south - 240);
  if (name === "海滨东区三十号") return Math.min(2.31, 1.19 + Math.max(0, east - 668) * 0.061);
  if (name === "海滨东区七号西坡") return Math.min(2.52, 1.14 + (south - 205) * 0.081);
  if (name === "海滨东区二号南坡") return Math.min(3.2, 1.96 + uphill);
  if (name === "海滨东区五号南坡")
    return Math.min(3.28, 1.95 + uphill, 1.04 + Math.max(0, south - 181) * 0.23);
  if (name === "海滨东区三号南坡" || name === "海滨东区九号南坡")
    return Math.min(3.71, 0.67 + Math.max(0, south - 158.25) * 0.46);
  if (name === "海滨东区十三号东坡") return Math.min(2.39, 0.41 + Math.max(0, east - 451) * 0.054);
  if (name === "海滨东区十七号南坡") return 0.45 + Math.max(0, east - 518) * 0.011;
  if (name === "海滨东区二十一号南坡") return Math.min(1.11, 0.65 + uphill);
  if (name === "海滨北段") return Math.min(2.72, 1.52 + uphill);
  if (name === "海滨东区八号南坡") return Math.min(3.43, 2.33 + uphill);
  if (name === "海滨东区二十五号") {
    if (east < 628) return 1.78;
    return 2.45 - Math.min(0.91, Math.max(0, (east - 656) * 0.045));
  }
  if (name === "海滨北坡" || name === "海滨东区二十四号") return Math.min(1.46, 0.76 + uphill);
  return Math.min(2.84, 1.38 + uphill);
}

export function residenceWalls(
  c: ResidencePen,
  terrainHeight: Elevation,
  lines: ResidenceEdge[] = residenceLines,
) {
  const base = c.base;
  const joints = new Map<string, Post>();
  for (const [name, kind, path] of lines) {
    const lingyun = name === "凌云六舍西坡";
    const fengting = name.startsWith("丰庭");
    const folding = name === "丰庭东院伸缩门";
    const sideDoor = name === "丰庭东院侧门";
    const slender = fengting && kind === "gate" && name !== "丰庭北院" && !folding;
    const ornate = fengting || name.startsWith("海滨新区") || lingyun || name === "凌云六舍西门";
    const notices = name === "国光路北";
    const arcade = notices || name === "国光北巷";
    const lintel = name === "大南北巷门楼";
    const haibinTerrace = name.startsWith("海滨五");
    const woodland = name === "海滨北段";
    const stairBank = name === "海滨东区三号南坡" || name === "海滨东区九号南坡";
    const eastBank = name.startsWith("海滨东区") || woodland;
    const lawn = name === "海滨东区二十三号东坪" || name === "海滨东区二十九号西坪";
    const slots = name === "海滨东区六号西坡" || name === "海滨东区七号西坡";
    const court = name.startsWith("凌云一舍");
    const mesh = court || (eastBank && (kind === "bank" || kind === "ledge"));
    const green = haibinTerrace || name === "海滨西坡" || mesh;
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1]!,
        [u, v] = path[i]!;
      const length = Math.hypot(u - x, v - z);
      const yaw = Math.atan2(z - v, u - x);
      c.place((x + u) / 2, (z + v) / 2, yaw);
      if (name === "大南五号院门") {
        const [left, right] = dananHinges;
        c.base = Math.max(terrainHeight(...left), terrainHeight(...right));
        dananLeaf(c, length, x === left[0] && z === left[1]);
        joints.set(Math.round(x * 1000) + "/" + Math.round(z * 1000), {
          x,
          z,
          yaw: Math.atan2(left[1] - right[1], right[0] - left[0]),
          color: granite,
          top: c.base + 2.19,
          kind,
        });
        continue;
      }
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
        const stepped = name === "芙蓉东路院门";
        const level = stepped ? center + furongGate.count * furongGate.rise : high;
        c.base = level;
        const uphill = bank ? Math.max(0, at(mid, -4) - high, at(mid, 4) - high) : 0;
        const paleRail = kind === "stoneRail" || name === "石井路堑";
        const bend = name === streetBank;
        const { x: east, z: south } = c.project(mid, 0);
        const lowerBank = name === "博后下巷南坡";
        const furongBank = name === "芙蓉六舍后坡";
        const cut =
          name === "博后下巷北坡" ||
          lowerBank ||
          name === "凌云四舍弯道" ||
          green ||
          name === "大南十六号草坡" ||
          lingyun ||
          name === "海滨路" ||
          name === "海滨新区石座";
        const leaf = name === "国光三号院门";
        const h =
          fengting && kind === "iron"
            ? name === "丰庭东院南段"
              ? 0.41
              : name.startsWith("丰庭三号")
                ? 0.095
                : 0.16
            : court
              ? name === "凌云一舍竹坡"
                ? 0.63
                : 0.235
              : bank
                ? bankHeight(name, east, south, uphill)
                : leaf
                  ? 0.065
                  : arcade
                    ? i > 1
                      ? 1.28
                      : notices
                        ? 1.82
                        : 1.54
                    : rise[kind];
        const top =
          level +
          h +
          (folding
            ? 1.965
            : sideDoor
              ? 2.048
              : court
                ? 1.98
                : lintel
                  ? 3.14
                  : slots
                    ? 0.871
                    : ornate && bank
                      ? extension.iron
                      : extension[kind]);
        const tint =
          fengting && gate && !slender
            ? granite
            : ornate
              ? iron
              : green
                ? "#337754"
                : bend
                  ? "#b89551"
                  : undefined;
        c.solid(mid, 0, w + 0.045, bank ? 0.735 : gate ? 0.51 : 0.42, top - low, true);
        if (leaf) markGateLeaf(c);
        if (name === "凌峰南坡") {
          const obstacle = c.game?.obstacles.at(-1);
          if (obstacle) obstacle.retainingWall = true;
        }
        for (const end of [a, b]) {
          // The masonry courses step with grade. Reserve red brick piers
          // for the actual ends of each arcade panel.
          if (arcade && Math.abs(end) < length / 2 - 0.001) continue;
          const p = c.project(end, 0);
          const key = Math.round(p.x * 1000) + "/" + Math.round(p.z * 1000);
          const prev = joints.get(key);
          if (!prev || gate || (prev.kind !== "gate" && top > prev.top))
            joints.set(key, { ...p, yaw, top, kind, color: tint, slender });
        }
        const foot = low - level - 0.21;
        if (stepped) courtSteps(c, foot - 0.2);
        if (gate) {
          c.support(mid, (foot + 0.1) / 2, 0, w, 0.1 - foot, 0.39, granite);
          if (folding) foldingScreen(c, w);
          else if (sideDoor) {
            c.add(pickets, 0, 0.105, 0, w - 0.13, 1.82, 1, iron);
            c.add(trim, 0, 0.218, 0, w - 0.13, 1.06, 1, brass);
          } else if (lintel) {
            // A recessed pair of leaves under a broad stone lintel.
            c.box(mid, 2.85, 0, w + 0.61, 0.42, 0.68, "#b5ad97");
            c.box(mid, 3.09, 0, w + 0.8, 0.125, 0.81, "#867967");
            c.box(mid, 2.44, 0, w, 0.42, 0.066, iron);
            for (const side of [-1, 1]) {
              const x = mid + side * w * 0.25;
              c.box(x, 0.87, 0, w * 0.5 - 0.032, 1.61, 0.064, "#283332");
              c.add(pickets, x, 1.67, 0, w * 0.5, 0.61, 1, iron);
              c.box(mid + side * 0.085, 1.16, 0, 0.038, 0.23, 0.11, "#888072");
            }
          } else leaves(c, w, ornate, slender);
          return;
        }
        if (kind === "hoop") {
          c.support(mid, (foot + h) / 2, 0, w + 0.015, h - foot, 0.16, "#939890");
          c.add(hoops, mid, h, 0, w, 1, 1, "#2b875d");
          return;
        }
        c.support(
          mid,
          (foot + h) / 2,
          0,
          w + 0.025,
          h - foot,
          depth,
          bank || kind === "brick" || kind === "pierced" || mesh
            ? "#726c60"
            : kind === "iron"
              ? "#938f80"
              : kind === "lime"
                ? "#f3efe7"
                : "#b8a990",
        );
        if (court) {
          c.add(ashlar, mid, foot, 0, w, h - foot, depth / 0.61, "#9a957e");
        } else if (furongBank) {
          // Small, pale diagonal blocks under a short band of growth in the
          // university's 2022 photograph. Keep the larger footing continuous.
          const cols = Math.ceil(w / 1.54);
          const rows = Math.ceil((h - foot) / 0.86);
          const height = (h - foot) / rows;
          const stones = ["#c5b9a5", "#d2cab7", "#bfb8a9", "#ccc4b5"];
          for (let col = 0; col < cols; col++) {
            for (let j = 0; j < rows; j++) {
              c.add(
                diagonal,
                a + ((col + 0.5) * w) / cols,
                foot + j * height,
                0,
                w / cols,
                height,
                1,
                stones[(Math.floor(east + 400) + col + 3 * j) % stones.length]!,
              );
            }
          }
          for (const end of [a, b]) {
            // Exposed ends have horizontal returns in the same pale stone.
            if ((i === 1 && end === -length / 2) || (i === path.length - 1 && end === length / 2))
              c.add(ashlar, end, foot, 0, depth + 0.048, h - foot, 0.19, "#c3baac", Math.PI / 2);
          }
          if (east > -338 || (east > -355 && east < -351))
            drape(c, a, w, h + 0.07, -1, 0.362, east > -332);
        } else if (eastBank) {
          const rows = Math.max(1, Math.round((h - foot) / 1.08));
          const height = (h - foot) / rows;
          const colors =
            woodland || stairBank || lawn
              ? ["#807960", "#726a54", "#90856b", "#908170"]
              : ["#a8a08d", "#a5937a", "#b9aa92", "#a8a08d"];
          for (let j = 0; j < rows; j++) {
            const end = (slots && w < 1.2) || (stairBank && Math.abs(u - x) < 0.1);
            c.add(
              end ? ashlar : fieldstone,
              mid,
              foot + j * height,
              0,
              w,
              height,
              depth / 0.61,
              colors[(Math.floor(east + south) + j * 3) % colors.length]!,
            );
          }
          if (slots) {
            terraceCoping(c, mid, w, h);
            return;
          }
          if (woodland) {
            // This line runs west. Put the vines on the road face.
            drape(c, a, w, h + 0.059, -1, 0.365, true);
            if (Math.sin(east * 0.24) > 0) drape(c, a, w, h * 0.57, -1, 0.356);
            // On the north side of 17 the wire is visible between patches
            // of new growth. Keep the posts and the road under the bank clear.
            if (east > 495 && east < 564 && Math.cos(east * 0.39) > 0.2)
              drape(c, a, w, h + 0.83, -1, 0.061, true);
          } else if (
            stairBank ||
            name === "海滨东区八号南坡" ||
            name === "海滨东区二十五号" ||
            (name === "海滨东区十三号东坡" && east > 457)
          ) {
            drape(c, a, w, h + 0.075, 1, 0.365, true);
            if (h > 1.41) drape(c, a, w, h * 0.6, 1, 0.352, true);
            if (stairBank || name === "海滨东区八号南坡" || name === "海滨东区二十五号") {
              // Short stems re-root along the mortar rather than floating
              // between the projecting return and the recess of the stair.
              const foliage = Math.sin(east * 0.58 + south * 0.4);
              drape(c, a, w, h * (0.83 + foliage * 0.063), 1, 0.376, true);
              if (h > 2.2 && foliage > -0.6) drape(c, a, w, h * (0.32 + foliage * 0.09), 1, 0.361);
            }
          }
        } else if (bank || kind === "brick" || kind === "pierced") {
          const rows = Math.ceil((h - foot) / 1.1);
          for (let j = 0; j < rows; j++)
            c.add(
              bend || cut ? diagonal : ashlar,
              mid,
              foot + (j * (h - foot)) / rows,
              0,
              w,
              (h - foot) / rows,
              depth / 0.61,
              (bend || cut ? ["#988774", "#a59079", "#978673"] : ["#ac9e87", "#b8a88e", "#b1a18b"])[
                (i + j) % 3
              ]!,
            );
        }
        const cap =
          kind === "brick" || name === "大南北巷街墙"
            ? "#944c39"
            : furongBank
              ? "#b6ac98"
              : cut || eastBank
                ? "#988974"
                : coping;
        if (notices && i === 1 && length > 4 && a <= 0 && b > 0) {
          // A shallow glazed case facing into the first lane. Colour fields
          // only, without reproducing any individual notice.
          const width = Math.min(2.65, length - 1.5);
          c.box(0, 1.09, 0.174, width, 1.12, 0.13, "#5a5444");
          c.box(0, 1.09, 0.247, width - 0.12, 0.98, 0.038, "#528583");
          c.box(0, 1.675, 0.235, width + 0.23, 0.07, 0.35, "#a09883");
          for (const side of [-1, 1]) {
            c.box(
              side * width * 0.25,
              1.12,
              0.273,
              width * 0.35,
              0.69,
              0.023,
              side === 1 ? "#dcd4ad" : "#b4bfae",
            );
            c.box(side * width * 0.25, 1.36, 0.292, width * 0.27, 0.058, 0.013, "#996151");
          }
        }
        if (name === "国光北巷" && i === 1 && east > -642 && east < -614)
          drape(c, a, w, h + 0.08, 1, 0.203, true);
        if (name === "芙蓉十三舍西坡") {
          // +Z faces downhill along this west-facing return.
          drape(c, a, w, h + 0.08, 1, 0.361, true);
          drape(c, a, w, h * 0.61, 1, 0.343);
        }
        if (name === "海滨五十二号边坡" && south < 216.8) {
          drape(c, a, w, h + 0.056, 1, 0.36, south > 211.5);
        }
        if (name === "海滨西坡" && kind === "rock" && south < 181) {
          drape(c, a, w, h + 0.056, -1, 0.36, true);
        }
        if (name === "凌云北路东院" && kind === "iron" && (south < -359 || south > -344)) {
          // Trailing leaves on the outside of the dark panels. Stop
          // short of the gate and keep the stone piers legible.
          drape(c, a, w, h + 1.31 + 0.19 * Math.sin(south), -1, 0.093, south < -360);
        }
        if (lingyun) {
          // Keep the joints visible below the loose growth on the fence.
          drape(c, a, w, h + 0.14, -1, 0.36);
          if (i > 1) drape(c, a, w, h + 1.14 + Math.sin(south) * 0.32, -1, 0.089, true);
        }
        if (name === "凌云北路上坡挡墙" && i <= 4) drape(c, a, w, h + 0.08, -1, 0.36);
        if (lowerBank && east < 121) drape(c, a, w, h + 0.08, -1, 0.361, true);
        if (lawn) {
          // Light transverse stones on the low garden edge. Leave the
          // stepped joints visible at eye height along the slope.
          const count = Math.ceil(w / 0.271);
          for (let k = 0; k < count; k++)
            c.box(
              a + ((k + 0.5) * w) / count,
              h + 0.026,
              0,
              w / count - 0.012,
              0.11,
              depth + 0.085,
              k % 3 ? "#b4a688" : "#9f9076",
            );
        } else c.box(mid, h + 0.026, 0, w + 0.016, 0.108, depth + 0.095, cap);
        if (kind === "iron" || (ornate && bank)) {
          if (ornate) c.add(trim, mid, h + 0.036, 0, w, 1, 1, brass);
          c.add(pickets, mid, h + 0.064, 0, w, 1.58, 1, iron);
          if (leaf) c.box(mid, 0.31, 0, w, 0.43, 0.05, iron);
        } else if (court) c.add(greenMesh, mid, h + 0.015, 0, w, 1.84, 1, "#22815a");
        else if (mesh) c.add(greenMesh, mid, h + 0.021, 0, w, 1, 1, "#286046");
        else if (kind === "garden") c.add(pickets, mid, h + 0.02, 0, w, 1.03, 1, iron);
        else if (kind === "pierced") {
          if (east > -647 && east < -640) {
            drape(c, a, w, h + 0.58, -1, 0.191, true);
            for (let j = 0; j < 9; j++) {
              const t = (j + 0.5) / 9;
              c.add(
                boss,
                a + w * t,
                h + 0.17 + 0.38 * Math.sin(t * 7 + i),
                -0.244,
                0.12,
                0.093,
                0.099,
                j % 2 ? "#983760" : "#bd5078",
              );
            }
          }
          c.add(lattice, mid, h + 0.064, 0, w, 0.406, 1, "#b7ad95");
          c.box(mid, h + 0.493, 0, w, 0.102, 0.4, "#83786a");
        } else if (kind === "rail") {
          c.box(mid, h + 0.681, 0, w, 0.16, 0.225, coping);
        } else if (paleRail) {
          c.add(balustrade, mid, h + 0.005, 0, w, extension[kind], 1, "#e2dfd0");
        } else if (name === "海滨五十二号边坡") {
          c.add(hoops, mid, h + 0.05, 0, w, 1.1, 1, "#338357");
        } else if (kind !== "brick" && kind !== "lime" && kind !== "rock")
          c.add(rail, mid, h + 0.005, 0, w, 1.1, 1, tint ?? (bank ? "#b7bcb7" : iron));
      };
      const n = gate ? 1 : Math.ceil(length / (court ? 2.35 : bank ? 2.72 : 3.2));
      for (let j = 0; j < n; j++) panel(length * (j / n - 0.5), length * ((j + 1) / n - 0.5));
    }
  }
  for (const { x, z, yaw, top, kind, color: tint, slender } of joints.values()) {
    if (kind === "rock") continue;
    if (kind === "hoop") {
      c.place(x, z, yaw);
      c.base = top;
      const length = top - terrainHeight(x, z) + 0.15;
      c.support(0, -length / 2, 0, 0.066, length, 0.066, "#256f50");
      continue;
    }
    const post = kind === "garden" || kind === "iron" || kind === "bank" || kind === "ledge";
    const size = slender
      ? 0.147
      : post
        ? 0.078
        : kind === "gate"
          ? 0.495
          : kind === "rail" || kind === "stoneRail"
            ? 0.24
            : 0.416;
    const color =
      tint ?? (kind === "brick" ? "#944c39" : kind === "bank" ? "#b7bcb7" : post ? iron : granite);
    c.place(x, z, yaw);
    c.base = top;
    const length = top - terrainHeight(x, z) + 0.22;
    c.support(0, -length / 2, 0, size, length, size, color);
    if (kind === "gate" && tint === granite) {
      // Dressed stone flanking the wide gates.
      for (let k = 0; k < 7; k++)
        c.box(
          0,
          (-length * (k + 0.5)) / 7,
          0,
          size + 0.018,
          length / 7 - 0.016,
          size + 0.018,
          k % 3 === 1 ? "#b7aa92" : "#c0b39d",
        );
    }
    if (kind === "gate" && tint === iron) {
      c.add(boss, 0, 0.067, 0, 0.095, 0.095, 0.095, brass);
    } else if (!post) {
      c.box(0, 0.025, 0, size + 0.084, 0.108, size + 0.084, kind === "brick" ? color : coping);
      if (kind === "gate") {
        c.box(0, 0.124, 0, size - 0.025, 0.105, size - 0.025, granite);
        if (Math.hypot(x - furongGate.x, z - furongGate.z) < 3)
          c.add(boss, 0, 0.341, 0, 0.185, 0.185, 0.185, "#ece8dc");
      }
    }
  }
  if (lines === residenceLines) {
    // A pair of square stone posts with milk glass globes frames the
    // north lane. Preserve the break between the two open railings.
    for (const [x, z] of [
      [-210, -75.2],
      [-202.25, -76.4],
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
