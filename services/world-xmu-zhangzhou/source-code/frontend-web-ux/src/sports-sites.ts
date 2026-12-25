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
    // EW49: 400 m at the first running line. The working radius
    // and lane width are nominal. VA1-0412 shows the straight
    // extending beyond the south curve on the eastern side.
    cap: (400 - 2 * Math.PI * (36.5 + 0.3)) / 4,
    radius: 36.5,
    lanes: 8,
    sprint: 1,
    verge: 47.8,
  },
  {
    // P puts the inner tangents at z ≈ 69 and 112 near x = -563.
    // J23-24 and EW49-02 show six lane intervals. The field is
    // described as 300 m. Infer the tangent for lane one's 30 cm
    // running line. The radius and registration remain estimates.
    x: -562.7,
    z: 90.26,
    yaw: -0.112,
    half: 38.95,
    width: 38.8,
    cap: (300 - 2 * Math.PI * (21.5 + 0.3)) / 4,
    radius: 21.5,
    lanes: 6,
    sprint: 1,
    verge: 33.14,
  },
];
export const pools = [
  { x: 750, z: -41 },
  { x: 735, z: -12 },
] as const;

type Sport = "pickleball" | "tennis" | "basket" | "volley" | "futsal";
export type Court = Pose & { kind: Sport; length: number; width: number };
export const courts: Court[] = [];
function group(kind: Sport, xs: number[], zs: number[], length: number, width: number, yaw = 0) {
  for (const x of xs) for (const z of zs) courts.push({ x, z, yaw, length, width, kind });
}
// 032. Eight outdoor cells to the east of the covered hall, away from the
// central residences. The street and the canal remain outside the fences.
group("tennis", [396, 431], [-190, -172, -154, -136], 33, 16.8);
// 030. VA1-0437 / VA2-0428: the surviving strip of three baskets
// is next to the cross path. The southern two thirds now contain
// three banks of five pickleball courts. EW71, EW105 and EW106
// establish the change of use, not the dimensions of the courts.
group("basket", [700], [-147, -131, -115], 30.6, 15.7);
export const pickle = { length: 20.5, width: 9.4, post: 3.36, top: 0.915 };
group(
  "pickleball",
  [633.25, 653.75, 674.25],
  [-149.8, -140.4, -131, -121.6, -112.2],
  pickle.length,
  pickle.width,
);
// 029. Two rows of four painted cells remain beside the archery range.
// The old inventory (EW49) predates conversion of its northern row.
group("volley", [734, 758], [-149, -137, -125, -113], 23.75, 12);
// 031,078. South end, tree-lined cross path, and longer north bank.
// The three small east-west strips on the plan each have opposing
// goals (H1-01 and H1-02). They share one level turf apron.
group("futsal", [387], [-61, -40, -19], 29, 21);
group("basket", [419, 451, 501, 533, 565, 597], [-65, -49, -33, -17], 30.6, 15.7);
// 080,084. Keep the green daytime surface in VA1-0149 distinct from
// the lighting and earlier blue-purple surface in J23-24.
group("basket", [-610], [17.7, 34.6], 30.6, 16.2, -0.066);
group("basket", [-578], [38], 30.6, 15.9, -0.066);
group("volley", [-578], [21], 25, 14, -0.066);
// EW75-19/24 and EW49-06/07. These are finishes of separate
// banks, not different game surfaces or collision permissions.
export function courtFinish(c: Court) {
  // VA2-0394: the pair beside the hall has a dark surround. A mesh
  // separates the two groups of three with blue and green surrounds.
  if (c.kind === "tennis") return c.z < -180 ? "hall-tennis" : c.x < 410 ? "blue-tennis" : "tennis";
  if (c.kind !== "basket") return c.kind;
  if (c.x < 0) return c.x < -600 ? "south" : "trackside";
  if (c.x > 475 && c.x < 613) return "cement";
  return "basket";
}
export const basketFoot = { x: 14.64, width: 1.18, depth: 1.26, height: 0.35 };
export const archery = { x: 786, z: -131, w: 17, d: 43, yaw: -Math.PI / 2 };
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
// Keep the full width of the sprint start clear even on the outside
// of the curve. A square apron projects beyond the tangent (EW49-02).
export function onSouthField(p: Point, margin = 0) {
  if (p.x < -650 || p.x > -470 || p.z < 35 || p.z > 143) return false;
  const f = pitches[1]!,
    q = toLocal(f, p);
  const r = f.radius + 1.22 * f.lanes + 0.52 + margin;
  return (
    (Math.abs(q.x) < 35 + margin && q.z > -39.84 - margin && q.z < -36.49 + margin) ||
    Math.hypot(Math.max(Math.abs(q.x) - f.cap, 0), q.z) < r ||
    (q.z >= f.radius - margin && q.z < r && q.x < -f.cap && q.x > -f.cap - 27 - margin)
  );
}
export function nearSports(p: Point) {
  return (
    (p.x > 159 && p.x < 1010 && p.z > -513 && p.z < 272) || Math.hypot(p.x + 564, p.z - 79) < 291
  );
}
// Each strip has a matching visible net or rail. Keep access gaps real on
// both sides of the south courts and at the ends of the tennis enclosure.
export const strips: (Pose & { length: number; height: number; rail: boolean; moved: boolean })[] =
  [];
function mesh(
  x: number,
  z: number,
  length: number,
  height: number,
  yaw = 0,
  rail = false,
  moved = false,
) {
  strips.push({ x, z, length, height, yaw, rail, moved });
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
// Leave two cross gates beside the pair at the west end. Entries
// are estimated. Avoid running a screen through a singles line.
mesh(413.5, -181, 30.5, 3.4, 0, false, true);
for (const side of [-1, 1]) {
  mesh(413.5 + side * 26.25, -181, 17.5, 3.4, 0, false, true);
  mesh(413.5, -153 + side * 14.75, 24.5, 3.4, Math.PI / 2, false, true);
}
// The two dark longitudinal separators seen across the blue apron.
// At both ends the players can reach all three banks via paved paths.
for (const x of [643.5, 664]) mesh(x, -131, 45.8, 2.65, Math.PI / 2, false, true);
// Side entrances and a shared gate between the volleyball and basketball courts.
mesh(-578, 13.2, 27.6, 3.1);
for (const side of [-1, 1]) {
  mesh(-578 + side * 8.9, 28.8, 9.8, 3.1);
  for (const half of [-1, 1]) mesh(-578 + side * 13.8, 21 + half * 5.1, 5.4, 3.1, Math.PI / 2);
}
for (const p of pitches) {
  const side = p.sprint;
  for (const i of [-1, 1]) {
    const t = local(p, i * (p.cap * 0.5 + 1.35), side * (p.x < 0 ? 32.27 : p.verge + 1.4));
    mesh(t.x, t.z, p.cap - 3.8, 1.06, p.yaw, true, p.x > 0);
  }
}
// Forecourt edges and the long backstop behind home plate.
mesh(-626.6, 25.6, 34, 3.3, Math.PI / 2);
mesh(-609.8, 8, 33, 3.3, -0.066);
mesh(diamond.x + 8, diamond.z - 8, 28, 5.1, Math.PI / 2);
mesh(diamond.x - 8, diamond.z + 8, 28, 5.1);
mesh(diamond.x + 5, diamond.z + 5, Math.sqrt(72), 5.1, Math.PI / 4);

export const lampsByCourts: (Point & { moved?: boolean })[] = [
  { x: -601, z: 5 },
  { x: -563, z: 9 },
  { x: -594.2, z: 45.91 },
  { x: 381, z: -201 },
  { x: 414, z: -201 },
  { x: 448, z: -201 },
  { x: 381, z: -125 },
  { x: 414, z: -125 },
  { x: 448, z: -125 },
  // Twin floodlights in the run-off areas along the southerly bank.
  ...[-180.35, -163, -145].flatMap((z) => [385, 396, 407].map((x) => ({ x, z, moved: true }))),
];

type Add = (
  x: number,
  z: number,
  w: number,
  d: number,
  high: number,
  low?: number,
  yaw?: number,
  roof?: undefined,
  displacesPriorGround?: boolean,
) => void;
export function sportsColliders(add: Add) {
  function at(
    p: Pose,
    x: number,
    z: number,
    w: number,
    d: number,
    top: number,
    bottom = 0,
    moved = false,
  ) {
    const q = local(p, x, z);
    add(q.x, q.z, w, d, top, bottom, p.yaw, undefined, moved);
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
  for (const { x, z } of floodlights) add(x, z, 0.63, 0.63, 17.4, 0, 0, undefined, x > 0);
  for (const { x, z, moved } of lampsByCourts) add(x, z, 0.19, 0.19, 8.6, 0, 0, undefined, moved);
  for (const s of strips) add(s.x, s.z, s.length, 0.118, s.height, 0, s.yaw, undefined, s.moved);
  // 029 canopy and shoulder-height backstop. The side directly
  // behind the targets is closed. Keep the practice-end door open.
  at(archery, 0, -8.13, 41.35, 0.54, 3.48, 0, true);
  at(archery, 0, 6.45, 38.5, 3.18, 3.29, 2.88, true);
  at(archery, 0, -7.7, 41.44, 1.41, 3.5, 3.33, true);
  for (let i = -5; i <= 5; i++) at(archery, 3.8 * i, 7.65, 0.14, 0.14, 3.04, 0, true);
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
    if (c.kind === "pickleball") {
      at(c, 0, 0, 0.085, pickle.post * 2, pickle.top, 0, true);
      for (const s of [-1, 1]) at(c, 0, s * pickle.post, 0.14, 0.14, pickle.top + 0.12, 0, true);
    }
    if (c.kind === "volley") {
      at(c, 0, 0, 0.08, 10.6, 2.39, 1.35, c.x > 0);
      for (const s of [-1, 1]) at(c, 0, s * 5.35, 0.14, 0.14, 2.57, 0, c.x > 0);
    }
    for (const s of [-1, 1]) {
      if (c.kind === "basket") {
        const p = basketFoot;
        at(c, s * p.x, 0, p.width, p.depth, p.height);
        at(c, s * p.x, 0, 0.31, 0.28, 3.32);
        at(c, s * 13.78, 0, 1.87, 0.22, 3.71, 2.02);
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
