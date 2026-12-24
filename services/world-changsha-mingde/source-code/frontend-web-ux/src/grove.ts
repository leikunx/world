import { pi, type Builder } from "./kit";
import { seeded, boundary, inside } from "./site";
import { trees, type Tree } from "./plantings";
import * as T from "three";
export const canopyColors = [
  0x547535, 0x668539, 0x597435, 0x859145, 0x476630, 0x496a38, 0x719144, 0x657936, 0x6c8938,
  0xb69639, 0x987834,
];
type Vertex = [number, number, number];
// Stratified branch heights and an independent azimuth sequence. Each branch carries
// two twig clusters plus a leader. Thin alpha-tested sprays preserve the silhouette.
function tree(b: Builder, t: Tree) {
  const { x, z, y, h, r, seed, tone } = t;
  const random = seeded(seed);
  const bark = 0x604934,
    crown = canopyColors[Math.floor(tone * canopyColors.length)]!;
  const root = h * 0.049;
  const depth = b.low ? 5 : 7;
  const base: Vertex = [x, y - 0.08, z];
  const fork: Vertex = [
    x + (random() - 0.5) * h * 0.068,
    y + h * 0.367,
    z + (random() - 0.5) * h * 0.071,
  ];
  const leader: Vertex = [
    x + (random() - 0.5) * r * 0.38,
    y + h * 0.87,
    z + (random() - 0.5) * r * 0.35,
  ];
  const start = random() * pi * 2;
  b.beam("branch", bark, base, fork, root * 1.17, root * 1.13, "bark");
  b.beam("branch", bark, fork, leader, root * 0.7, root * 0.67, "bark");
  b.add("branch", 0x49382b, x, y - 0.14, z, root * 1.77, 0.75, root * 1.77, 0, "bark");
  b.add("panel", 0xffffff, x, y + 0.012, z, r * 2.38, 0.006, r * 2.38, 0, "shadow");
  const leaves = new T.Color(crown);
  for (let j = 0; j <= depth; j++) {
    const q = j / depth,
      a = start + 2.39996 * j + random() * 0.46;
    const length = j === depth ? 0 : r * (0.61 + random() * 0.09) * Math.sqrt(1 - q * 0.77);
    const source: Vertex = [
      fork[0] + (leader[0] - fork[0]) * q * 0.74,
      fork[1] + (leader[1] - fork[1]) * q * 0.74,
      fork[2] + (leader[2] - fork[2]) * q * 0.74,
    ];
    const tip: Vertex = [
      x + length * Math.cos(a),
      y + h * (0.544 + q * 0.327 + random() * 0.052),
      z + length * Math.sin(a),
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
    const size = r * (0.96 + random() * 0.21) * (b.low ? 1.28 : 1);
    const color = leaves.clone().multiplyScalar(0.65 + q * 0.43 + random() * 0.3);
    for (let k = 0; k < (b.low ? 4 : 7); k++) {
      const rot = a + k * 1.938;
      const lateral = k < 2 ? 0.13 : 0.25;
      const u = tip[0] + Math.cos(rot) * size * lateral,
        v = tip[2] + Math.sin(rot) * size * lateral;
      const offset = (random() - 0.43) * size * 0.33,
        scale = size * (0.88 + random() * 0.28);
      const y = tip[1] + offset;
      if (!b.low && (k === 2 || k === 4))
        b.beam("branch", bark, elbow, [u, y, v], root * 0.147, root * 0.147);
      b.add(
        "sprig",
        color,
        u,
        y - scale * 0.45,
        v,
        scale,
        scale * 0.9,
        0.24,
        rot,
        "leaves",
        k % 3 === 0 ? -1.1 : -0.4 - random() * 0.32,
        random() * 0.64 - 0.32,
      );
    }
  }
}
export function grove(b: Builder, zone: "outside" | "north" | "west" | "south" | "east") {
  for (const t of trees) {
    const area = !inside(t.x, t.z, boundary)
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
    0x7e983f,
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
