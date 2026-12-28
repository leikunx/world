import { originalPlan, laterBend } from "./edition";
import { pi, type Builder } from "./kit";
import { crownLean, planterRadius, streetSide } from "./sports-canopy";
import { seeded, boundary, inside } from "./site";
import { bambooBeds, trees, type Tree } from "./plantings";
import * as T from "three";
export const canopyColors = [
  0x547535, 0x668539, 0x597435, 0x859145, 0x476630, 0x496a38, 0x719144, 0x657936, 0x6c8938,
  0xb69639, 0x987834,
];
const evergreen = [0x466727, 0x536f2a, 0x325529, 0x4d6a30, 0x658336, 0x3f642f, 0x537834];
const trimmed = [0x667954, 0x506a44, 0x60764e, 0x526845];
const courts = [0x58774f, 0x617f4d, 0x4c714f, 0x637a47, 0x768444, 0x5b7e55];
const sheltered = [0x3d552c, 0x4c622c, 0x384f31, 0x47652f];
const verge = [0x53663e, 0x576e42, 0x4a653d, 0x4d5f3c];
const groups = {
  SW: trimmed,
  E: courts,
  S: courts,
  SX: courts,
  G: courts,
  Q: courts,
  C: courts,
  WX: sheltered,
  X: sheltered,
  W: verge,
  NW: verge,
  N: verge,
};
export function canopyColor(t: Tree) {
  const group =
    t.plot && Object.hasOwn(groups, t.plot) ? groups[t.plot as keyof typeof groups] : undefined;
  const palette =
    t.bank || t.northGarden || t.campusRow
      ? evergreen
      : (group ?? (t.plot && (!t.retained || t.tone > 0.81) ? evergreen : canopyColors));
  return palette[Math.floor(t.tone * palette.length)]!;
}

// Continuous pale stone coping and smaller soil disc leave a legible rim
// from above. The roots and leaf shadows sit on the correct surface.
function treeBed(b: Builder, { x, z, y }: Tree) {
  const d = 2 * planterRadius,
    floor = y - 0.47;
  b.add("column", 0x9b9784, x, floor + 0.048, z, d, 0.12, d, 0, "stone");
  b.add("column", 0xdad5bd, x, floor + 0.15, z, d - 0.11, 0.24, d - 0.11, 0, "stone");
  b.add("column", 0xeee7d4, x, floor + 0.38, z, d, 0.082, d, 0, "stone");
  b.add("column", 0x534331, x, floor + 0.46, z, d - 0.43, 0.01, d - 0.43);
  for (let i = 0; i < 6; i++) {
    const a = (i * pi) / 3;
    shrub(b, x + 0.68 * Math.cos(a), y, z + 0.68 * Math.sin(a), 0.18, 0.17, 0x526a30);
  }
}
type Vertex = [number, number, number];

// The pruned canopy keeps one outline. Texture cards follow its surface,
// with a smaller dense core covering the gaps between the cards from above.
function clippedTree(b: Builder, { x, z, y, h, r, seed, tone }: Tree) {
  const random = seeded(seed);
  const rise = Math.min(r * 1.02, h * 0.38);
  const center = y + h - rise;
  const trunk = h - 1.43 * rise;
  const green = new T.Color(0x365c34).multiplyScalar(0.92 + tone * 0.21);
  b.add("branch", 0x554b38, x, y - 0.04, z, h * 0.065, trunk, h * 0.065, 0, "bark");
  b.add("bead", 0x29492b, x, center - 0.85 * rise, z, 1.71 * r, 1.7 * rise, 1.71 * r);
  const levels = [-0.68, -0.32, 0.05, 0.42, 0.77];
  const density = [8, 12, 12, 12, 8];
  for (const [level, fraction] of levels.entries()) {
    const count = density[level]!;
    const start = random() * pi * 2;
    for (let i = 0; i < count; i++) {
      const a = start + (i * 2 * pi) / count;
      const q = fraction + (random() - 0.5) * 0.075;
      const offset = r * (0.87 + random() * 0.07) * Math.sqrt(1 - q * q);
      const card = rise * (0.54 + random() * 0.13);
      const brightness = 0.95 + q * 0.23 + random() * 0.42;
      const width = r * (0.6 + random() * 0.11);
      const roll = (random() - 0.5) * 0.34;
      if (b.low && i % 2) continue;
      b.add(
        "sprig",
        green.clone().multiplyScalar(brightness),
        x + offset * Math.cos(a),
        center + q * rise - card / 2,
        z + offset * Math.sin(a),
        width,
        card,
        0.13,
        pi * 0.5 - a,
        "leaves",
        -Math.asin(q),
        roll,
      );
    }
  }
  b.add(
    "sprig",
    green,
    x,
    center + rise * 0.61,
    z,
    r * 0.79,
    rise * 0.64,
    0.13,
    0,
    "leaves",
    -pi / 2,
  );
}
// Stratified branch heights and an independent azimuth sequence. Each branch carries
// two twig clusters plus a leader. Thin alpha-tested sprays preserve the silhouette.
export function tree(b: Builder, t: Tree) {
  if (t.clipped) return clippedTree(b, t);
  const { x, z, y, h, r, seed, plot } = t;
  const pruned = plot === "SW";
  if (pruned) treeBed(b, t);
  const random = seeded(seed);
  const bark = 0x604934,
    crown = canopyColor(t);
  const root = plot ? Math.min(h * 0.049, r * 0.152) : h * 0.049;
  const dense =
    t.bank ||
    t.northGarden ||
    t.campusRow === "relief" ||
    plot === "N" ||
    plot === "A" ||
    plot === "Q" ||
    plot === "C" ||
    plot === "NE";
  // Multi-level broadleaf canopy in the continuous belts. The lower
  // tier sits above the paths and almost reaches the bank in the bend.
  const lowFork = dense
    ? Math.min(h * 0.43, Math.max(plot === "N" ? 1.5 : 2.55, h * 0.29))
    : h * 0.367;
  const [shiftX, shiftZ] = t.bank ? ([-1.08, 0.36] as const) : crownLean(plot, t.number);
  const leanX = t.leanX ?? shiftX;
  const leanZ = t.leanZ ?? shiftZ;
  const broad = plot === "N" || plot === "A" || plot === "NE";
  const foreground = plot === "X" || plot === "Y";
  // W gives the two sides of the entrance separately. The existing
  // trunks clear the gate, paths and roads. Mature trees branch lower on
  // the lake side, with a broad, continuous canopy on the outer avenue.
  const avenue =
    t.bank ||
    (!originalPlan &&
      !plot &&
      x > 150 &&
      x < 196.5 &&
      ((z < -55 && z > -164) || (z > -16 && z < 20)));
  const spread = avenue
    ? x < 155
      ? 1.63
      : 1.34
    : plot === "SX"
      ? 0.83
      : plot === "S" || plot === "NW"
        ? 0.92
        : plot === "NE"
          ? 1.28
          : plot === "N"
            ? 1.22
            : plot === "C" || plot === "Q"
              ? 1.24
              : plot === "A"
                ? 1.17
                : plot === "X"
                  ? 0.97
                  : 1;
  const lengthScale = plot === "A" && z < -102 && x < 8 ? 1.33 : plot === "NE" ? 1.21 : 1;
  const court = plot === "E";
  const tallCourt = court && h > 6.5;
  const narrowWalk = plot === "W" && (t.number ?? 18) <= 7;
  const depth = t.bank
    ? 10
    : plot
      ? pruned
        ? 16
        : dense || court || narrowWalk
          ? 10
          : 8
      : b.low
        ? 5
        : 7;
  const base: Vertex = [x, y - 0.08, z];
  const fork: Vertex = [
    x + (random() - 0.5) * h * 0.068 + leanX * 0.16,
    y + lowFork,
    z + (random() - 0.5) * h * 0.071 + leanZ * 0.16,
  ];
  const leader: Vertex = [
    x + (random() - 0.5) * r * 0.38 + leanX * 0.85,
    y + h * 0.87,
    z + (random() - 0.5) * r * 0.35 + leanZ * 0.85,
  ];
  const start = random() * pi * 2;
  const painted = t.exerciseBed || plot === "W" || plot === "WX";
  if (!painted) b.beam("branch", bark, base, fork, root * 1.17, root * 1.13, "bark");
  b.beam("branch", bark, fork, leader, root * 0.7, root * 0.67, "bark");
  if (painted) {
    // Pale lower bark, small square soil opening and a flush stone surround.
    if (!t.exerciseBed) {
      const d = plot === "W" ? 0.92 : 1.07;
      b.box(0xb5ab98, x, 0.09, z, d + 0.17, 0.019, d + 0.17, -0.046, "stone");
      b.box(0x665546, x, 0.105, z, d, 0.01, d, -0.046);
    }
    const f = Math.min(0.91, 0.98 / (fork[1] - base[1]));
    const end: Vertex = [
      base[0] + (fork[0] - base[0]) * f,
      base[1] + (fork[1] - base[1]) * f,
      base[2] + (fork[2] - base[2]) * f,
    ];
    b.beam("branch", 0xf2eacf, base, end, root * 1.26, root * 1.24, "bark");
    b.beam("branch", bark, end, fork, root * 1.01, root * 0.98, "bark");
  }
  b.add(
    "branch",
    painted ? 0xece5d1 : 0x49382b,
    x,
    y - 0.14,
    z,
    root * 1.77,
    0.75,
    root * 1.77,
    0,
    "bark",
  );
  b.add(
    "panel",
    0xffffff,
    x,
    (pruned ? y - 0.381 : t.exerciseBed ? y - 0.336 : y) + 0.012,
    z,
    r * 2.38,
    0.006,
    r * 2.38,
    0,
    "shadow",
  );
  const leaves = new T.Color(crown);
  if (plot && !b.low) {
    for (let n = 0; n < 4; n++) {
      const a = start + pi * 0.5 * n;
      const flare = Math.min(pruned ? 0.52 : 0.62, root * 1.8);
      b.beam(
        "branch",
        0x513c29,
        [x, y + root * 1.22, z],
        [x + flare * Math.cos(a), y - 0.085, z + flare * Math.sin(a)],
        root * 0.37,
        root * 0.32,
        "bark",
      );
    }
  }
  for (let j = 0; j <= depth; j++) {
    const q = j / depth,
      a = start + 2.39996 * j + random() * 0.46;
    const length =
      j === depth
        ? 0
        : plot
          ? r *
            ((pruned ? 0.59 : broad ? 0.63 : tallCourt ? 0.449 : court ? 0.49 : 0.52) +
              random() * (pruned ? 0.048 : 0.13)) *
            Math.sqrt(1 - (q - (court ? 0.37 : 0.45)) ** 2 * (court ? 2.39 : 2.5))
          : r * (0.61 + random() * 0.09) * Math.sqrt(1 - q * 0.77);
    const source: Vertex = [
      fork[0] + (leader[0] - fork[0]) * q * 0.74,
      fork[1] + (leader[1] - fork[1]) * q * 0.74,
      fork[2] + (leader[2] - fork[2]) * q * 0.74,
    ];
    const tip: Vertex = [
      x + length * Math.cos(a) + leanX,
      y +
        (dense
          ? lowFork + (h * 0.895 * lengthScale - lowFork) * q + h * (0.046 + random() * 0.059)
          : h *
            (plot
              ? (pruned
                  ? 0.415 + 0.476 * q
                  : court
                    ? 0.374 + 0.56 * q
                    : narrowWalk
                      ? 0.405 + 0.428 * q
                      : 0.458 + 0.393 * q) +
                random() * 0.034
              : avenue
                ? 0.433 + q * 0.454 + random() * 0.038
                : 0.544 + q * 0.327 + random() * 0.052)),
      z + length * Math.sin(a) + leanZ,
    ];
    const elbow: Vertex = [
      source[0] * 0.62 + tip[0] * 0.38,
      source[1] * 0.31 + tip[1] * 0.69,
      source[2] * 0.62 + tip[2] * 0.38,
    ];
    if (j < depth) {
      b.beam(
        "branch",
        bark,
        source,
        elbow,
        root * (0.49 - q * 0.19),
        root * (0.49 - q * 0.19),
        "bark",
      );
      b.beam("branch", bark, elbow, tip, root * 0.278, root * 0.278, "bark");
    }
    const size =
      r *
      spread *
      (plot
        ? ((broad
            ? 1.185
            : tallCourt
              ? 0.989
              : court || narrowWalk
                ? 1.123
                : dense
                  ? 1.025
                  : pruned
                    ? 0.954
                    : foreground
                      ? 0.76
                      : 0.905) +
            random() * 0.13) *
          (b.low ? 1.075 : 1)
        : (0.96 + random() * 0.21) * (b.low ? 1.28 : 1));
    const tint = avenue
      ? 1.19
      : broad
        ? 1.68
        : foreground
          ? 1.62
          : plot === "S" || court
            ? 2.08
            : plot === "WX"
              ? 1.26
              : plot === "W" || plot === "SX"
                ? 1.62
                : plot
                  ? 1.85
                  : 1;
    const color = leaves.clone().multiplyScalar((0.65 + q * 0.43 + random() * 0.3) * tint);
    // Keep forks and branch tips identical at both quality settings.
    const spray = plot ? seeded(seed * 47 + j * 2551) : random;
    for (let k = 0; k < (b.low ? 4 : 7); k++) {
      const rot = a + k * 1.938;
      const lateral = pruned ? 0.056 : plot ? (k < 2 ? 0.06 : 0.128) : k < 2 ? 0.13 : 0.25;
      const u = tip[0] + Math.cos(rot) * size * lateral,
        v = tip[2] + Math.sin(rot) * size * lateral;
      const offset = (spray() - 0.43) * size * (pruned ? 0.108 : 0.33),
        scale = size * (0.88 + spray() * 0.28);
      // Lift the lower tier above the footpath. The photographed
      // street-side crowns are smaller and more closely clipped at the base.
      const flat = pruned || court || narrowWalk || avenue;
      const tier = flat
        ? Math.min(1.84, h * (narrowWalk ? 0.28 : court && t.number === 13 ? 0.19 : 0.34))
        : 0;
      const minY = t.y + tier;
      const naturalY = tip[1] + offset - (court && t.number === 13 ? 0.42 : 0);
      const rise = scale * (court ? (t.number === 13 ? 1.19 : 0.895) : narrowWalk ? 1.074 : 0.9);
      const y = flat ? Math.max(naturalY, minY + 0.375 * rise) : naturalY;
      if (!b.low && (k === 2 || k === 4))
        b.beam("branch", bark, elbow, [u, y, v], root * 0.147, root * 0.147);
      b.add(
        "sprig",
        color,
        u,
        y - rise * 0.5,
        v,
        scale,
        rise,
        0.24,
        rot,
        "leaves",
        k % 3 === 0 ? -1.1 : -0.4 - spray() * 0.32,
        spray() * 0.64 - 0.32,
      );
    }
  }
}
// A row of clumps, each with a common rootstock and several culms. Keep
// roots and leaders stable across device tiers. Sprays start at real nodes.
function bamboo(b: Builder) {
  for (const { x, z, width, depth, height } of bambooBeds) {
    b.box(0xa29d8d, x, -0.01, z, width, 0.32, depth, 0, "stone");
    b.box(0xd0c7b2, x, 0.308, z, width + 0.04, 0.061, depth + 0.04, 0, "stone");
    b.box(0x544733, x, 0.361, z, width - 0.26, 0.014, depth - 0.26);
    const groups = Math.floor(depth / 0.77);
    for (let i = 0; i < groups; i++) {
      const rng = seeded(6012 + i * 791 + groups * 47);
      const u = x + (rng() - 0.5) * 0.32;
      const v = z + ((i + 0.5) / groups - 0.5) * (depth - 0.36);
      const root: Vertex = [u, 0.34, v];
      for (let j = 0; j < 3; j++) {
        const a = i * 2.4 + j * 2.09 + rng() * 0.4;
        const tip = (height - 0.63) * (0.72 + 0.28 * rng());
        const shade = rng() < 0.5 ? 0x758044 : 0x637243;
        const radius = 0.037 + rng() * 0.025;
        const lean = 0.17 + rng() * 0.29;
        const point = (f: number): Vertex => [
          u + Math.cos(a) * lean * f,
          root[1] + (tip - root[1]) * f,
          v + Math.sin(a) * lean * f,
        ];
        const top = point(1);
        b.beam("branch", shade, root, top, radius, radius);
        for (let k = 1; k <= 6; k++) {
          const pos = point(k / 6);
          if (!b.low)
            b.add(
              "column",
              0x49572e,
              pos[0],
              pos[1] - 0.016,
              pos[2],
              radius * 1.16,
              0.021,
              radius * 1.16,
            );
          if (k < 3 || (b.low && k % 2)) continue;
          const angle = a + k * 2.4;
          const len = 0.24 + 0.13 * Math.sin(k * 1.6 + a);
          const twig: Vertex = [
            pos[0] + len * Math.sin(angle),
            pos[1] + 0.19,
            pos[2] + len * Math.cos(angle),
          ];
          b.beam("branch", shade, pos, twig, radius * 0.34, radius * 0.25);
          b.add(
            "sprig",
            k % 2 ? 0x7d953d : 0x597938,
            twig[0],
            twig[1] - 0.16,
            twig[2],
            b.low ? 0.84 : 0.63,
            0.49,
            0.045,
            angle,
            "leaves",
            0.26,
            k % 2 ? -0.51 : 0.48,
          );
        }
      }
    }
  }
}

export function grove(
  b: Builder,
  zone: "roadside" | "outside" | "north" | "west" | "south" | "east",
) {
  for (const t of trees) {
    // The weeping crowns share the lazy lakeside batch.
    if (t.willow) continue;
    const area =
      t.plot && streetSide(t.plot)
        ? "roadside"
        : !inside(t.x, t.z, boundary)
          ? "outside"
          : t.x < 0
            ? "west"
            : t.z < -77
              ? "north"
              : t.z > 20
                ? "south"
                : "east";
    if (zone === area) tree(b, t);
  }
  if (zone === "north") bamboo(b);
  if (zone === "south" && laterBend) arcadeVerge(b);
  return b.build("林荫 · " + zone);
}
export function shrub(
  b: Builder,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  color: number,
  topColor = 0x7e983f,
) {
  for (let j = 0; j < (b.low ? 5 : 8); j++) {
    const a = j * pi * 0.76 + x * z;
    b.add(
      "sprig",
      color,
      x + r * 0.51 * Math.cos(a),
      y + h * (j % 2 ? 0.06 : 0.01),
      z + r * 0.51 * Math.sin(a),
      r * 1.66,
      h * 1.39,
      0.08,
      a,
      "leaves",
      -0.55 + Math.sin(j) * 0.38,
      0.24 * Math.cos(a),
    );
  }
  b.add(
    "sprig",
    topColor,
    x,
    y + 0.82 * h - r * 0.96,
    z,
    r * 1.9,
    r * 1.92,
    0.075,
    0,
    "leaves",
    -pi * 0.5,
    0.25,
  );
}

// 043. The narrow strips sit beside the piers. Keep breaks where the
// transverse road, gallery doors and the two paths meet the walk.
function arcadeVerge(b: Builder) {
  const rnd = seeded(43061);
  for (const [x, a, c] of [
    [55.42, 22.67, 28.06],
    [60.6, 22.65, 28.06],
    [55.43, 37.67, 48.48],
    [55.43, 53.93, 62.72],
    [60.7, 60.22, 63.82],
    [55.41, 64.12, 69.36],
    [60.6, 69.19, 70.02],
  ] as const) {
    const count = Math.ceil((c - a) / 0.68);
    for (let i = 0; i <= count; i++) {
      shrub(
        b,
        x + 0.19 * (rnd() - 0.5),
        0.014,
        a + ((c - a) * i) / count,
        0.435 + rnd() * 0.116,
        0.359 + 0.153 * rnd(),
        i % 3 ? 0x475e31 : 0x607d38,
      );
    }
  }
}
