import { local, toLocal, type Pose, type Point } from "./survey";

// Ground, rendering and contact share these poses. Dimensions are estimates in
// game metres. XUJC plan and XMU illustrated chart differ in age and scale.
export const pitches = [
  {
    x: 724,
    z: -219,
    yaw: 0,
    half: 50,
    width: 60,
    cap: 42,
    radius: 33,
    lanes: 8,
    sprint: -1,
    verge: 46,
  },
  {
    x: -564,
    z: 87.8,
    yaw: -0.085,
    half: 42,
    width: 38,
    cap: 34,
    radius: 22,
    lanes: 8,
    sprint: 1,
    verge: 35.6,
  },
];
export const pools = [
  { x: 750, z: -41 },
  { x: 735, z: -12 },
] as const;

type Sport = "tennis" | "basket" | "volley" | "futsal";
export type Court = Pose & { kind: Sport; length: number; width: number };
export const courts: Court[] = [];
function group(kind: Sport, xs: number[], zs: number[], length: number, width: number, yaw = 0) {
  for (const x of xs) for (const z of zs) courts.push({ x, z, yaw, length, width, kind });
}
// 032. Eight outdoor cells to the east of the covered hall, away from the
// central residences. The street and the canal remain outside the fences.
group("tennis", [396, 431], [-190, -172, -154, -136], 33, 16.8);
// 029-030. The new plan divides the old nine-cell east bank between nets
// and an archery enclosure. The precise north court count is unconfirmed.
group("basket", [638, 669, 700], [-147, -131, -115], 30, 15.6);
group("volley", [734, 758], [-146, -131, -116], 22, 13);
// 031,078. South end, tree-lined cross path, and longer north bank.
// The three small east-west strips on the plan each have opposing
// goals (H1-01 and H1-02). They share one level turf apron.
group("futsal", [387], [-61, -40, -19], 29, 21);
group("basket", [419, 451, 501, 533, 565, 597], [-65, -49, -33, -17], 30.6, 15.7);
// 080,084. South photographs distinguish the violet pair from the small
// fenced blue-green court below the dining hall.
group("basket", [-610], [17.7, 34.6], 30.6, 16.2, -0.066);
group("basket", [-578], [38], 30.6, 15.9, -0.066);
group("volley", [-578], [21], 25, 14, -0.066);
export const archery = { x: 786, z: -131, w: 17, d: 43 };
export const diamond = { x: 515, z: 96, base: 27.43, r: 56, offset: 38 };
// Stand origins at the leading edge of the lower row. Positive local Z
// points towards the track. The canopy sits above the spectator aisle.
export const stands = [
  { x: 724, z: -268.8, yaw: 0, rows: 8, length: 100 },
  { ...local(pitches[1]!, 0, -36.9), yaw: pitches[1]!.yaw, rows: 4, length: 70 },
];
export function standLevel(x: number, z: number) {
  if (!((x > 672 && x < 776 && z > -280 && z < -267) || (x > -604 && x < -524 && z > 41 && z < 59)))
    return 0;
  for (const p of stands) {
    const q = toLocal(p, { x, z });
    if (Math.abs(q.x) > p.length / 2) continue;
    const k = Math.floor((0.41 - q.z) / 0.82);
    if (k >= 0 && k < p.rows) return (k + 1) * 0.34;
  }
  return 0;
}
export const floodlights = pitches.flatMap((p) =>
  [-1, 1].flatMap((side) =>
    [-1, 0, 1].map((i) => ({
      ...local(p, i * p.half, side * p.verge),
      side,
      yaw: p.yaw,
    })),
  ),
);
export function nearSports(p: Point) {
  return (
    (p.x > 159 && p.x < 1010 && p.z > -513 && p.z < 272) || Math.hypot(p.x + 564, p.z - 79) < 291
  );
}
// Each strip has a matching visible net or rail. Keep access gaps real on
// both sides of the south courts and at the ends of the tennis enclosure.
export const strips: (Pose & { length: number; height: number; rail: boolean })[] = [];
function mesh(x: number, z: number, length: number, height: number, yaw = 0, rail = false) {
  strips.push({ x, z, length, height, yaw, rail });
}
function enclosure(x: number, z: number, w: number, d: number, h: number, gap: number) {
  for (const s of [-1, 1]) {
    mesh(x, z + (s * d) / 2, w, h);
    for (const t of [-1, 1])
      mesh(x + (s * w) / 2, z + (t * (gap + d)) / 4, (d - gap) / 2, h, Math.PI / 2);
  }
}
// Continuous touchline screens and one offset access gate per end.
// The fence material is visible in H1. Gate positions are estimates.
for (const s of [-1, 1]) {
  mesh(387, -40 + s * 31.5, 30, 4.2);
  const x = 387 + s * 15;
  for (const z of [-61, -40, -19]) {
    mesh(x, z - 8.5, 4, 4.2, Math.PI / 2);
    mesh(x, z + 3.5, 14, 4.2, Math.PI / 2);
  }
}
enclosure(archery.x, archery.z, archery.w, archery.d, 4.8, 3.2);
enclosure(413.5, -163, 70, 71.4, 3.4, 4.4);
// Side entrances and a shared gate between the volleyball and basketball courts.
mesh(-578, 13.2, 27.6, 3.1);
for (const side of [-1, 1]) {
  mesh(-578 + side * 8.9, 28.8, 9.8, 3.1);
  for (const half of [-1, 1]) mesh(-578 + side * 13.8, 21 + half * 5.1, 5.4, 3.1, Math.PI / 2);
}
for (const p of pitches) {
  const side = p.sprint;
  for (const i of [-1, 1]) {
    const t = local(p, i * (p.cap * 0.5 + 1.35), side * (p.verge + 1.4));
    mesh(t.x, t.z, p.cap - 3.8, 1.06, p.yaw, true);
  }
}
// Forecourt edges and the long backstop behind home plate.
mesh(-626.6, 25.6, 34, 3.3, Math.PI / 2);
mesh(-609.8, 8, 33, 3.3, -0.066);
mesh(diamond.x + 8, diamond.z - 8, 28, 5.1, Math.PI / 2);
mesh(diamond.x - 8, diamond.z + 8, 28, 5.1);
mesh(diamond.x + 5, diamond.z + 5, Math.sqrt(72), 5.1, Math.PI / 4);

export const lampsByCourts = [
  { x: -601, z: 5 },
  { x: -563, z: 9 },
  { x: -590, z: 48 },
  { x: 381, z: -201 },
  { x: 414, z: -201 },
  { x: 448, z: -201 },
  { x: 381, z: -125 },
  { x: 414, z: -125 },
  { x: 448, z: -125 },
];

type Add = (
  x: number,
  z: number,
  w: number,
  d: number,
  high: number,
  low?: number,
  yaw?: number,
) => void;
export function sportsColliders(add: Add) {
  function at(p: Pose, x: number, z: number, w: number, d: number, top: number, bottom = 0) {
    const q = local(p, x, z);
    add(q.x, q.z, w, d, top, bottom, p.yaw);
  }
  const north = stands[0]!;
  // Six masts separated by five tensile bays on the west stand.
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 5.35;
    at(north, x, -6.54, 0.315, 0.33, 9.82);
    for (let j = 0; j < 6; j++) {
      at(north, x, -6.54 + (j + 0.5) * 0.86, 0.22, 0.91, 7.88, 5.06 + j * 0.3);
    }
  }
  for (let i = 0; i < 8; i++)
    at(north, 0, 1.52 - i * 1.1, 27.06, 1.23, 7.48 + i * 0.31, 6.58 + i * 0.062);
  for (const p of stands) {
    const last = p.rows * 0.82 - 0.41;
    at(p, 0, -last - 0.07, p.length, 0.14, p.rows * 0.34 + 1.04);
    for (const side of [-1, 1])
      at(p, (side * p.length) / 2, -last / 2, 0.118, last, p.rows * 0.34 + 1.04);
  }
  for (const { x, z } of floodlights) add(x, z, 0.63, 0.63, 17.4);
  for (const { x, z } of lampsByCourts) add(x, z, 0.19, 0.19, 8.6);
  for (const s of strips) add(s.x, s.z, s.length, 0.118, s.height, 0, s.yaw);
  for (const p of pitches)
    for (const side of [-1, 1]) {
      const x = p.half * side;
      at(p, x + 2 * side, 0, 0.12, 7.47, 2.5);
      for (const sign of [-1, 1]) {
        at(p, x + side, 3.66 * sign, 2.1, 0.14, 2.5);
        at(p, x, p.width * 0.5 * sign, 0.06, 0.06, 1.6);
      }
      at(p, x, 0, 0.16, 7.41, 2.54, 2.38);
    }
  for (const c of courts) {
    if (c.kind === "tennis") at(c, 0, 0, 0.15, 12.86, 1.12);
    if (c.kind === "volley") {
      at(c, 0, 0, 0.08, 10.6, 2.39, 1.35);
      for (const s of [-1, 1]) at(c, 0, s * 5.35, 0.14, 0.14, 2.57);
    }
    for (const s of [-1, 1]) {
      if (c.kind === "basket") {
        at(c, s * 14.64, 0, 0.31, 0.28, 3.32);
        at(c, s * 13.48, 0, 2.56, 1.89, 4.04, 2.86);
      }
      if (c.kind === "futsal") {
        at(c, s * 13.5, 0, 0.1, 3.1, 2.1);
        at(c, s * 12.5, 0, 0.1, 3.1, 2.1, 1.95);
        for (const k of [-1, 1]) at(c, s * 13, k * 1.5, 1.1, 0.11, 2.08);
      }
    }
  }
  for (const pool of pools)
    for (const s of [-1, 1])
      for (let i = 0; i < 8; i++) add(pool.x + s * 24.1, pool.z - 8.75 + i * 2.5, 0.72, 0.62, 0.68);
}
