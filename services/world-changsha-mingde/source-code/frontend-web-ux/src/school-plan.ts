import { facadePlan, gallery } from "./gallery-plan";
import { wings, type Wing } from "./site";
import { roomSolids, type Room } from "./desk-plan";

// One shared section for the exterior, stairs, fit-out and walking support.
// The room sizes and division of bays are reconstruction choices, not a survey.
export const storey = 3.65,
  slab = 0.28,
  clearHeight = storey - slab,
  wall = 0.21;
export const doorOffset = 1.05,
  doorWidth = 1.16,
  doorHeight = 2.26;
export const flight = { count: 11, tread: 0.31, riser: storey / 22, rail: 0.94, gap: 0.16 };
export const levelY = (k: number) => gallery.floor + storey * k;

type Bay = "room" | "under" | "link" | "stair" | "single";
export interface Section {
  a: number;
  b: number;
  type: Bay;
  rooms: Room[];
}
// Upper landings stay open across the transverse links. The undercrofts
// carry classrooms above them. Keep the middle wing's western gable intact.
const divisions: Record<string, Bay[]> = {
  乐诚堂北翼: ["room", "under", "stair", "room", "room", "room", "link"],
  乐诚堂中翼: ["room", "room", "stair", "room", "room", "link"],
  乐诚堂南翼: ["room", "under", "room", "stair", "room", "room", "link"],
  国际部: ["room", "stair", "room", "room", "single"],
  达材楼: ["room", "room", "stair", "room", "under", "room", "link"],
  成德楼北翼: ["link", "room", "room", "stair", "room", "room", "single"],
  成德楼南翼: ["link", "room", "stair", "room"],
};
function plan(wing: Wing, index: number) {
  const p = facadePlan(wing);
  const name = wing[0];
  const face = p.z - p.depth / 2,
    south = face + p.depth;
  const front = face + gallery.recess + wall;
  const rearWalk = name !== "成德楼南翼";
  const back = Math.min(
    front + 10.64,
    south - wall - (rearWalk ? Math.min(2.38, Math.max(0, south - wall - front - 8.54)) : 0),
  );
  const rear = rearWalk ? Math.max(south, back + wall + 2.14) : south;
  let next = 0;
  const sections: Section[] = divisions[name]!.map((type, i) => {
    const a = p.left + next * p.pitch;
    next += type === "stair" || type === "single" ? 1 : 2;
    const b = p.left + next * p.pitch;
    const rooms: Room[] = [];
    if (type === "room" || type === "under") {
      for (let k = type === "room" ? 0 : 1; k < p.n; k++) {
        rooms.push({
          left: a + wall / 2,
          right: b - wall / 2,
          front,
          back,
          y: levelY(k),
          variant: index * 43 + i * 19 + k * 3,
        });
      }
    }
    return { a, b, type, rooms };
  });
  if (next !== p.bays) throw Error("未闭合的开间 · " + name);
  const bay = sections.find((s) => s.type === "stair")!;
  const mid = (bay.a + bay.b) / 2;
  const start = front + 1.04;
  const turn = start + flight.count * flight.tread;
  const stair = {
    x: mid,
    start,
    turn,
    a: bay.a + wall / 2,
    b: bay.b - wall / 2,
    up: (bay.a + mid) / 2,
    down: (bay.b + mid) / 2,
    landing: turn + 1.05,
  };
  const passages = sections.filter(
    (s) => s.type === "link" || s.type === "single" || s.type === "under",
  );
  const rooms = sections.flatMap((s) => s.rooms);
  return { ...p, name, index, face, front, rearWalk, back, rear, sections, stair, passages, rooms };
}

export type School = ReturnType<typeof plan>;
export const schools = wings.filter((wing) => wing[6] === "class").map(plan);
export const schoolOf = (wing: Wing) => schools.find((p) => p.name === wing[0])!;
export const schoolAt = (x: number, z: number, pad = 0) =>
  schools.find(
    (p) => x >= p.left - pad && x <= p.right + pad && z >= p.face - pad && z <= p.rear + pad,
  );
export const schoolDoors = (r: Room) => [r.left + doorOffset, r.right - doorOffset] as const;
export const classAt = (p: School, x: number, z: number, rise: number) =>
  p.rooms.find(
    (r) =>
      Math.abs(r.y - gallery.floor - rise) < 0.01 &&
      x >= r.left &&
      x <= r.right &&
      z >= r.front - wall &&
      z <= r.back,
  );
export const onStairs = (p: School, x: number, z: number) =>
  x > p.stair.a && x < p.stair.b && z > p.stair.start && z <= p.back;

// The two upper galleries at 成德楼 meet at an open return high over the
// covered ground route. Their first bays share the same open end landing.
const chengNorth = schools.find((p) => p.name === "成德楼北翼")!;
export const chengSouth = schools.find((p) => p.name === "成德楼南翼")!;
export const schoolBridge = {
  left: chengSouth.left,
  right: chengSouth.sections[0]!.b,
  north: chengNorth.rear,
  south: chengSouth.face,
  n: chengNorth.n,
};
// The lake-facing gallery turns at the brick gable. Use the existing corner
// columns of the two wings as bearings. The court below stays at grade.
export const eastLink = {
  ...schoolBridge,
  left: chengNorth.x,
  right: chengSouth.right,
};
export const eastLanding = {
  ...schoolBridge,
  left: chengSouth.right,
  right: chengSouth.right + 1.68,
  north: chengSouth.face,
  south: chengSouth.front - wall,
};
function over(span: typeof schoolBridge, x: number, z: number, margin: number) {
  return (
    x >= span.left - margin &&
    x <= span.right + margin &&
    z >= span.north - margin &&
    z <= span.south + margin
  );
}
export const eastLinkAt = (x: number, z: number, margin = 0) =>
  over(eastLink, x, z, margin) || over(eastLanding, x, z, margin);
export const bridgeAt = (x: number, z: number, margin = 0) =>
  over(schoolBridge, x, z, margin) || eastLinkAt(x, z, margin);
export const linkEnd = (p: School, side: number) =>
  (p === chengNorth && side === 1) || (p === chengSouth && side === -1);

// Trim only the two facing parapets at the new crossing. Rendering and
// collision must leave precisely the same openings between the columns.
export function parapet(p: School, side: number, bay: number, oldLayout = false) {
  let a = p.left + bay * p.pitch,
    b = a + p.pitch;
  if (linkEnd(p, side)) {
    if (bay < 2) return;
    if (!oldLayout && p === chengNorth && Math.abs(a - eastLink.left) < 0.001) a = eastLink.right;
    if (!oldLayout && p === chengSouth && bay === p.bays - 1) b = eastLink.left;
  }
  return { x: (a + b) / 2, width: b - a };
}

// Two short runs flank the wall notices. Preserve the existing gallery,
// lake path and pavilion levels. A parallel ramp rejoins at the top.
const foot = chengSouth.rear + 0.52,
  tread = 0.32,
  grade = 0.095;
const upperFoot = foot - 5.32,
  summit = upperFoot - 3 * tread;
const top = gallery.floor + 0.26;
export const chengdeEntry = {
  west: eastLanding.left,
  divider: eastLanding.right,
  east: eastLanding.right + 1.2,
  foot,
  upperFoot,
  summit,
  landing: summit - 1.22,
  grade,
  top,
  tread,
  rise: (top - grade) / 9,
};
export const entryRails = [
  [chengdeEntry.divider, summit, foot],
  [chengdeEntry.east, eastLanding.south, foot],
] as const;
export function approachHeight(x: number, z: number) {
  const a = chengdeEntry;
  if (x < a.west || x > a.east || z < eastLanding.north || z > foot) return;
  if (z <= eastLanding.south) return gallery.floor;
  if (z < a.landing)
    return (
      gallery.floor +
      (top - gallery.floor) * ((z - eastLanding.south) / (a.landing - eastLanding.south))
    );
  if (z <= summit) return top;
  if (x >= a.divider) return grade + (top - grade) * ((foot - z) / (foot - summit));
  const steps =
    z <= upperFoot
      ? 7 + Math.floor((upperFoot - z) / tread)
      : Math.min(6, 1 + Math.floor((foot - z) / tread));
  return grade + a.rise * steps;
}

// The upper galleries of the north wing project into the inner court in
// three groups. Keep a continuous walking line behind their guardrails.
export function projects(p: School, side: number, bay: number) {
  return side === 1 && p.name === "乐诚堂北翼" && [1, 2, 5, 6, 9, 10].includes(bay);
}
export const balconyDepth = 1.14;
export function schoolGround(x: number, z: number) {
  if (over(schoolBridge, x, z, 0)) return gallery.floor;
  const entry = approachHeight(x, z);
  if (entry !== undefined) return entry;
  const p = schoolAt(x, z, gallery.step);
  if (!p || x < p.left || x > p.right) return;
  const beyond = Math.max(p.face - z, z - p.rear);
  if (beyond <= gallery.edge) return gallery.floor;
  if (beyond <= gallery.step) return gallery.tread;
}
// Select the connected tread, never the highest floor below a top-down ray.
// The turn is shared by the two runs. A smooth eye path over the nosings
// avoids twenty-two camera jolts per storey. The feet stay within one riser.
export function walkingWing(x: number, z: number, prev: number) {
  let p = schoolAt(x, z);
  if (!p && prev > 0) {
    const near = schoolAt(x, z, balconyDepth);
    if (
      near &&
      z > near.rear &&
      x >= near.left &&
      x <= near.right &&
      projects(near, 1, Math.floor((x - near.left) / near.pitch))
    )
      p = near;
  }
  return p;
}
export function stairProfile(s: School["stair"], x: number, z: number) {
  const t = Math.min(1, Math.max(0, (z - s.start) / (s.turn - s.start)));
  return storey * (x < s.x ? t / 2 : 1 - t / 2);
}
export function support(x: number, z: number, prev: number): number | undefined {
  const p = walkingWing(x, z, prev);
  if (!p && !bridgeAt(x, z)) return prev === 0 ? 0 : undefined;
  if (p && onStairs(p, x, z)) {
    const profile = stairProfile(p.stair, x, z);
    const lower = Math.round((prev - profile) / storey);
    if (lower < 0 || lower >= p.n - 1) return;
    return lower * storey + profile;
  }
  const k = Math.round(prev / storey);
  if (k < 0 || k >= (p?.n ?? schoolBridge.n)) return;
  return k * storey;
}

type Solid = (x: number, z: number, w: number, d: number, hi: number, lo?: number) => void;
export function schoolSolids(p: School, solid: Solid, oldLayout = false) {
  const { left, right, front, back, face, rear, stair: s, n } = p;
  // The ceiling over the last landing and the eaves also prevent flight.
  solid(p.x, (face + rear) / 2, p.width + 1.32, rear - face + 1.52, p.top, levelY(n) - slab);
  const full = levelY(n);
  if (p.name === "乐诚堂北翼" || linkEnd(p, -1)) {
    const side = linkEnd(p, -1) ? -1 : 1;
    const line = side > 0 ? rear : face;
    solid(p.x, line + side * 0.74, p.width + 0.64, 1.48, full + 1.46, full - 0.34);
  }
  for (const side of [-1, 1]) {
    const z = side > 0 ? rear : face;
    if (side > 0 && !p.rearWalk) continue;
    for (let i = 0; i <= p.bays; i++) {
      const x = left + i * p.pitch;
      solid(x, z, 0.53, 0.54, full);
      if (i === p.bays) continue;
      const rail = parapet(p, side, i, oldLayout);
      if (!rail) continue;
      const ext = projects(p, side, i) ? balconyDepth : 0;
      solid(rail.x, z + side * ext, rail.width, 0.225, full, levelY(1) - 0.19);
      if (ext > 0)
        for (const e of [0, 1])
          if (!projects(p, side, i + e * 2 - 1))
            solid(x + e * p.pitch, z + (side * ext) / 2, 0.22, ext, full, levelY(1) - 0.19);
    }
  }
  for (const x of [left, right]) {
    const start = !oldLayout && p === chengSouth && x === right ? eastLanding.south : face;
    solid(x, (start + rear) / 2, 0.23, rear - start, full, levelY(1) - 0.19);
  }
  if (!oldLayout && p === chengSouth) {
    for (const [x, a, b] of entryRails)
      solid(x, (a + b) / 2, 0.096, b - a, chengdeEntry.top + 0.98);
  }
  for (let i = 0; i < p.sections.length; i++) {
    const section = p.sections[i]!,
      previous = p.sections[i - 1];
    const closed = (a: Section | undefined) => a?.type === "room" || a?.type === "stair";
    const partition = closed(section) || closed(previous);
    const base = partition ? 0 : levelY(1) - 0.16;
    if (partition || section.type === "under" || previous?.type === "under")
      solid(section.a, (front + back) / 2, wall, back - front + 2 * wall, full, base);
    if (i === p.sections.length - 1 && (closed(section) || section.type === "under"))
      solid(
        right,
        (front + back) / 2,
        wall,
        back - front + 2 * wall,
        full,
        closed(section) ? 0 : levelY(1) - 0.16,
      );
    if (section.rooms.length) {
      const r = section.rooms[0]!;
      const [l, h] = schoolDoors(r);
      const post = (x: number, end: number) =>
        solid((x + end) / 2, front - wall / 2, end - x, wall, full, r.y);
      post(r.left, l - doorWidth / 2);
      post(l + doorWidth / 2, h - doorWidth / 2);
      post(h + doorWidth / 2, r.right);
      solid((r.left + r.right) / 2, back + wall / 2, r.right - r.left, wall, full, r.y);
      for (const x of [l - doorWidth / 2 - 0.035, h + doorWidth / 2 + 0.035])
        solid(x, front + 0.55, 0.08, 1.1, full, r.y);
      for (const room of section.rooms) roomSolids(room, solid);
    }
    if (p.passages.includes(section)) {
      for (const x of [section.a, section.b]) {
        for (const z of [front - wall / 2, back + wall / 2]) solid(x, z, 0.5, 0.48, full);
      }
    }
  }
  if (p.clock) solid(p.sections.at(-1)!.a + 0.23, (front + back) / 2, 0.32, 4.83, 3.02);
  solid(s.x, back + wall / 2, s.b - s.a, wall, full);
  solid(s.x, (s.start + s.turn) / 2, flight.gap, s.turn - s.start, full);
  solid((s.x + s.b) / 2, s.start, s.b - s.x, 0.12, levelY(1) - 0.67);
  solid((s.x + s.a) / 2, s.start, s.x - s.a, 0.12, full, levelY(n - 1) - 0.12);
}

export function bridgeSolids(solid: Solid) {
  const { left, right, north, south, n } = schoolBridge;
  for (const x of [left, right]) {
    solid(x, (north + south) / 2, 0.235, south - north, levelY(n), levelY(1) - 0.19);
    solid(x, (north + south) / 2, 0.52, 0.52, levelY(n));
  }
  solid(
    (left + right) / 2,
    (north + south) / 2,
    right - left,
    south - north,
    levelY(n) + 0.43,
    levelY(n) - slab,
  );
  const base = levelY(1) - 0.54,
    top = levelY(n - 1) + 1.125;
  for (const span of [eastLink, eastLanding]) {
    const { left: a, right: b, north: c, south: d } = span;
    if (span === eastLink) for (const u of [a, b]) solid(u, (c + d) / 2, 0.32, d - c, top, base);
    else {
      for (const v of [c, d]) solid((a + b) / 2, v, b - a, 0.32, top, base);
      solid(b, (c + d) / 2, 0.32, d - c, top, base);
    }
  }
}

// Layout 6 preserves the visitor's altitude, floor and orientation. Only a
// former flight between the wings or a point displaced by the railings may
// move. Never rescue a pose that was already inside a wing or its eaves.
export function recoverChengde(
  x: number,
  z: number,
  altitude: number,
  allowed: (x: number, z: number, h: number) => boolean,
) {
  const handrail = entryRails.some(
    ([u, a, b]) =>
      Math.abs(x - u) < 0.358 && z > a - 0.31 && z < b + 0.31 && altitude < chengdeEntry.top + 0.98,
  );
  const approach = approachHeight(x, z) ?? 0;
  if (!handrail && !(altitude > 0 && (eastLinkAt(x, z, 0.47) || approach > altitude + 0.12)))
    return;
  if (schoolAt(x, z, 0.31)) return;
  // Test the former parapets, piers and eaves too. Being within the new
  // footprint alone does not prove that this was a legitimate old flight.
  const feet = altitude ? altitude + 0.12 : grade;
  let blocked = false;
  const test: Solid = (u, v, w, d, hi, lo = 0) => {
    if (
      feet < hi &&
      feet + 1.8 > lo &&
      Math.abs(x - u) < w / 2 + 0.31 &&
      Math.abs(z - v) < d / 2 + 0.31
    )
      blocked = true;
  };
  schoolSolids(chengNorth, test, true);
  schoolSolids(chengSouth, test, true);
  if (blocked) return;
  for (let i = 1; i <= 40; i++) {
    for (const u of [x - i / 10, x + i / 10])
      if (allowed(u, z, altitude)) return { x: u, z, altitude };
  }
}
