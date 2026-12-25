import type { Campus } from "./campus";
import { terrainHeight } from "./relief";
import { Paving } from "./postcard-paving";
import { laneWidth, lanes, tracks, shangxian, yanwu } from "./track-plan";
import { exerciseArea } from "./field-exercise";
import { drawGoal } from "./football-goal";

const chalk = "#fcfcf3";
type Field = typeof shangxian;
export const goals = [
  ...[shangxian, yanwu].flatMap((field) =>
    [-1, 1].map((side) => ({
      field,
      u: (side * field.pitch.length) / 2,
      v: 0,
      yaw: (side * Math.PI) / 2,
      width: 7.32,
      height: 2.44,
      depth: 2.12,
    })),
  ),
  // Two mobile goals next to the home straight, visible in the campus photo
  // and the overhead image. The portable frame dimensions are estimates.
  ...[-26, 26].map((u) => ({
    field: shangxian,
    u,
    v: -31.65,
    yaw: Math.PI,
    width: 5,
    height: 2,
    depth: 1.54,
  })),
];

function oval(p: Paving, f: Field) {
  const { radius: r, length: half, north } = f;
  const rubber = north ? "#17619b" : "#af3f32",
    edge = north ? "#218880" : "#419c75";
  const perimeter = (a: number, b: number, y: number, tint: string) => {
    for (const s of [-1, 1]) {
      p.slab(-half, half, s * a, s * b, y, tint);
      p.ring(s * half, 0, a, b, y, tint, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : 2 * Math.PI);
    }
  };
  const outside = r + lanes * laneWidth;
  perimeter(r - (north ? 2.31 : 2.37), r + 0.02, 0.021, edge);
  if (north) {
    for (const side of [-1, 1]) {
      // The turquoise run-off fills the ends between the goals and the
      // bends (144 and 147). The grass rectangle overlaps the inner edge.
      const start = side === 1 ? 0 : Math.PI;
      p.ring(side * half, 0, 0, r - 2.12, 0.018, edge, start, start + Math.PI);
      p.slab(-half, half, side * (r - 2.42), side * f.turf.straight, 0.023, "#497f46");
    }
  }
  perimeter(r - 0.015, outside, 0.027, rubber);
  if (north) perimeter(outside - 0.015, outside + f.outerStrip, 0.02, edge);
  for (let j = 0; j <= lanes; j++) {
    const line = r + j * laneWidth;
    perimeter(line - 0.046, line + 0.046, 0.042, chalk);
  }
  for (const s of [-1, 1]) {
    // White finish stripe and stagger marks on the opposite bend.
    p.slab(s * (half - 0.06), s * (half + 0.06), -outside, -r, 0.044, chalk);
    for (let j = 0; j < lanes; j++) {
      const d = r + j * laneWidth,
        a = (s === 1 ? 0 : Math.PI) + 0.73 + 0.088 * j;
      p.ring(s * half, 0, d + 0.21, d + 0.93, 0.044, chalk, a, a + 0.003);
    }
  }
}
function pitch(p: Paving, f: Field) {
  const w = f.pitch.length / 2,
    d = f.pitch.width / 2;
  const line = (x: number, z: number, sx: number, sz: number) =>
    p.slab(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2, 0.068, chalk);
  const { halfLength, halfWidth } = f.turf;
  p.slab(-halfLength, halfLength, -halfWidth, halfWidth, 0.031, "#457f41");
  for (let j = 0; j < 16; j++)
    p.slab(-w + (j * w) / 8, -w + ((j + 1) * w) / 8, -d, d, 0.039, j % 2 ? "#48813e" : "#679745");
  for (const s of [-1, 1]) {
    line(s * w, 0, 0.128, 2 * d + 0.128);
    line(0, s * d, 2 * w, 0.128);
    for (const [length, width] of [
      [5.5, 18.32],
      [16.5, 40.32],
    ] as const) {
      line(s * (w - length), 0, 0.12, width);
      for (const side of [-1, 1]) line(s * (w - length / 2), (side * width) / 2, length, 0.12);
    }
    const spot = s * (w - 11);
    p.ring(spot, 0, 0.001, 0.158, 0.072, chalk);
    const b = Math.acos(5.5 / 9.15),
      a = (-s * Math.PI) / 2;
    p.ring(spot, 0, 9.08, 9.21, 0.07, chalk, a - b, a + b);
    for (const end of [-1, 1]) {
      const direction = Math.atan2(-s, -end);
      p.ring(
        s * w,
        end * d,
        0.94,
        1.06,
        0.07,
        chalk,
        direction - Math.PI / 4,
        direction + Math.PI / 4,
      );
    }
  }
  line(0, 0, 0.124, 2 * d);
  p.ring(0, 0, 9.08, 9.21, 0.069, chalk);
  p.ring(0, 0, 0.001, 0.158, 0.072, chalk);
}
export function playFields(c: Campus) {
  const { ox, oz, axis, base, lot, rooftop } = c;
  c.rooftop = false;
  c.lot = "";
  for (const f of tracks) {
    c.place(f.x, f.z, -f.angle);
    c.base = undefined;
    const p = new Paving();
    oval(p, f);
    pitch(p, f);
    p.finish(c);
    c.base = terrainHeight(f.x, f.z);
    for (const g of goals) {
      if (g.field !== f) continue;
      const pos = f.point(g.u, g.v);
      c.place(pos.x, pos.z, -f.angle + g.yaw);
      drawGoal(c, g.width, g.height, g.depth);
    }
  }
  exerciseArea(c);
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.rooftop = rooftop;
}
