import { artDoors, squareSurface } from "./arts-square-plan";
import { beforeStand, originalPlan, edition, revisedGround } from "./edition";
import { stagePiers, stageRear, stageRoof } from "./stand-plan";
import { rostrum as r, deck, landing, standSteps } from "./field-plan";
import { sideDoors } from "./covered-plan";
import { librarySouth } from "./library-entrance-plan";
import { wings, type Wing } from "./site";
import { courtFloor } from "./gym-plan";
import { artsEntry, offset, track, type Frame } from "./fixtures";

export { r as rostrum, deck, landing, standSteps };

export type HallSolid = (
  x: number,
  z: number,
  w: number,
  d: number,
  hi: number,
  lo?: number,
  yaw?: number,
) => void;

function local([a, b, yaw]: Frame, x: number, z: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return { u: (x - a) * c - (z - b) * s, v: (x - a) * s + (z - b) * c };
}

export function rostrumSurface(x: number, z: number) {
  if (beforeStand || x > -147 || x < -173) return;
  const { u, v } = local(track, x, z);
  const t = Math.abs(v);
  if (u > r.front || u < r.rear || t > r.edge) return;
  if (u <= r.inner || t >= landing) return deck;
  if (t < r.foot) return r.start;
  return r.start + Math.min(r.count, 1 + Math.floor((t - r.foot) / r.run)) * r.rise;
}
export function rostrumSolids(solid: HallSolid) {
  if (beforeStand) return;
  const put = (u: number, v: number, w: number, d: number, hi: number, lo = 0) => {
    const [x, z] = offset(track, u, v);
    solid(x, z, w, d, hi, lo, track[2]);
  };
  for (const sign of [-1, 1]) {
    put(-53.6, (sign * (75.5 + r.edge)) / 2, 13, 75.5 - r.edge, 7.95);
    put(-46.5, sign * 57, 0.36, 0.36, 18);
    put(r.front, (sign * (r.foot + r.edge)) / 2, 0.12, r.edge - r.foot, deck + 1.1);
    put(-54.35, sign * r.edge, 11, 0.19, deck + 1.17);
  }
  put(r.inner, 0, 0.18, landing * 2, deck + 1.07);
  if (revisedGround) {
    const { u, depth, jamb, middle, openSill, openHead, headDepth } = stageRear;
    put(u, 0, depth, 2 * r.edge, openSill);
    put(u, 0, depth, 2 * r.edge, openHead + headDepth, openHead);
    for (const sign of [-1, 1])
      put(u, (sign * (r.edge + jamb)) / 2, depth, r.edge - jamb, openHead, openSill);
    put(u, 0, depth, middle, openHead, openSill);
    for (const v of stagePiers)
      put(u, v, depth, v === 0 ? middle : 0.4, stageRoof.bearing, openHead + headDepth);
    // The under-canopy truss envelope follows the lower chord.
    put(
      stageRoof.u,
      0,
      stageRoof.depth,
      stageRoof.width,
      stageRoof.eaves + 0.3,
      stageRoof.bearing - 0.06,
    );
  } else {
    put(r.rear + 0.2, 0, 0.5, 2 * r.edge, 10.5);
    put(-52.3, 0, 16, 36, 12.55, 10.45);
    for (let i = -2; i <= 2; i++) put(-57.8, i * 7.6, 0.62, 0.64, 11.2);
  }
}

// The southwest entrance and the estimated access on the northeast
// diagonal share the same floor. Preserve the old R10 route and both
// indoor links. Widths, rises and indoor fittings are provisional.
export const artFloor = 0.935,
  artCeiling = 4.04;
export const artWest = { x: 15, z: 45, w: 29.5, d: 15.7, turn: 49.3 };
export const artEast = { x: 36.6, z: 64.6, w: 15.5, d: 22.7, turn: 32.25 };
export const artOpening = 1.62;
export const foyer = {
  half: 1.62,
  span: 6.42,
  radius: 17,
  landing: 1.74,
  run: 0.335,
  count: 6,
  rise: 0.14,
};
export const ramp = { start: -17.1, end: -8.2, mid: 1.83, w: 1.76, back: -0.97 };
export const rampFront = ramp.mid + ramp.w / 2;
// The northeast chamfer on way 470178181 is straight. Keep the curved
// predecessor only in saved comparison editions.
export const curvature = (u: number, earlier = !!edition) =>
  earlier
    ? Math.sqrt(foyer.radius ** 2 - u * u) - foyer.radius + 0.082
    : -0.78 * Math.max(0, Math.abs(u) - foyer.span * 0.75);
export const artSteps = Array.from({ length: foyer.count }, (_, i) => ({
  edge: foyer.landing + i * foyer.run,
  y: artFloor - i * foyer.rise,
}));
const { span } = foyer;
const c = Math.cos(artsEntry[2]),
  s = Math.sin(artsEntry[2]);
const corner = (u: number) =>
  Math.max((29.75 - artsEntry[0] - c * u) / s, (53.25 - artsEntry[1] + s * u) / c);
const bays = (earlier: boolean) =>
  Array.from({ length: 16 }, (_, i) => {
    const u = ((i - 7.5) * span) / 8,
      a = u - span / 16,
      b = u + span / 16;
    const m = curvature(a, earlier),
      n = curvature(b, earlier);
    const back = Math.min(corner(a), corner(b)) - 0.09;
    return {
      i,
      u,
      v: (m + n) / 2,
      w: Math.hypot(m - n, b - a),
      yaw: Math.atan2(m - n, b - a),
      back,
      glass: Math.abs(u) > foyer.half,
    };
  });
export const arcBays = bays(!!edition);
export function hallSurface(x: number, z: number, earlier = !!edition) {
  if (x < -10) return courtFloor(x, z);
  if (z < 31 || z > 81 || x < -5 || x > 53) return;
  if (
    (x >= 0.25 && x <= 29.75 && z >= 37.15 && z <= 52.85) ||
    (x >= 28.85 && x <= 44.35 && z >= 53.25 && z <= 75.95)
  )
    return artFloor;
  if (x >= -4.5 && x <= 30.5 && z >= 31.7 && z < 37.15) return 0.136;
  const { u, v } = local(artsEntry, x, z);
  const lobby = earlier
    ? undefined
    : squareSurface(x, z, artFloor, foyer.landing, foyer.run, foyer.count, foyer.rise);
  if (lobby !== undefined) return lobby;
  if (u >= ramp.start && u <= ramp.end && Math.abs(v - ramp.mid) <= ramp.w / 2) {
    return 0.095 + ((artFloor - 0.095) * (u - ramp.start)) / (ramp.end - ramp.start);
  }
  if (u >= ramp.end && u <= -span && v >= ramp.back && v <= rampFront) return artFloor;
  if (Math.abs(u) > span || v < corner(u) - 0.12) return;
  const distance = v - curvature(u, earlier);
  for (const step of artSteps) if (distance <= step.edge) return step.y;
}

type ArtWall = { x: number; z: number; w: number; d: number };
export function artWalls(west: boolean, earlier = !!edition) {
  const room = west ? artWest : artEast;
  const { x, z, w, d, turn } = room;
  const left = x - w / 2,
    right = x + w / 2,
    front = z - d / 2,
    back = z + d / 2;
  const walls: ArtWall[] = [
    { x: left + 0.19, z, w: 0.38, d },
    { x, z: back - 0.19, w, d: 0.38 },
  ];
  if (west) {
    walls.push({ x, z: front + 0.19, w, d: 0.38 });
    for (const [a, b] of [
      [front, turn - artOpening],
      [turn + artOpening, back],
    ] as const)
      walls.push({ x: right - 0.19, z: (a + b) / 2, w: 0.38, d: b - a });
  } else {
    walls.push({ x: right - 0.19, z, w: 0.38, d });
    for (const [a, b] of [
      [left, turn - artOpening],
      [turn + artOpening, right],
    ] as const)
      walls.push({ x: (a + b) / 2, z: front + 0.19, w: b - a, d: 0.38 });
  }
  if (!earlier) {
    if (west) {
      walls.splice(1, 1);
      for (const [a, b] of [
        [left, artDoors.west - artOpening],
        [artDoors.west + artOpening, right],
      ] as const)
        walls.push({ x: (a + b) / 2, z: back - 0.19, w: b - a, d: 0.38 });
    } else {
      walls.shift();
      for (const [a, b] of [
        [front, artDoors.east - artOpening],
        [artDoors.east + artOpening, back],
      ] as const)
        walls.push({ x: left + 0.19, z: (a + b) / 2, w: 0.38, d: b - a });
    }
  }
  return walls;
}
export const artExhibits = (west: boolean) =>
  west
    ? [6, 14.75, 23.5].map((x) => ({ x, z: 43.32, w: 4.41, d: 0.82 }))
    : [59.45, 68.52].map((z) => ({ x: 37.38, z, w: 0.82, d: 4.41 }));

export function hallSolids(solid: HallSolid, newFront: HallSolid = solid, earlier = !!edition) {
  const put = (u: number, v: number, w: number, d: number, hi: number, lo = 0, angle = 0) => {
    const [x, z] = offset(artsEntry, u, v);
    solid(x, z, w, d, hi, lo, artsEntry[2] + angle);
  };
  for (const west of [false, true]) {
    const { x, z, w, d } = west ? artWest : artEast;
    solid(x, z, w + 0.34, d + 0.39, 15.48, artCeiling);
    for (const a of [...artWalls(west, earlier), ...artExhibits(west)])
      solid(a.x, a.z, a.w, a.d, artCeiling);
  }
  if (!earlier) {
    solid(artDoors.west, 52.66, 2 * artOpening, 0.41, artCeiling, artFloor + 2.59);
    solid(29.04, artDoors.east, 0.41, 2 * artOpening, artCeiling, artFloor + 2.59);
  }
  const changed = (u: number, v: number, w: number, d: number, hi: number, lo = 0, angle = 0) => {
    const [x, z] = offset(artsEntry, u, v);
    newFront(x, z, w, d, hi, lo, artsEntry[2] + angle);
  };
  for (const a of earlier === !!edition ? arcBays : bays(earlier)) {
    changed(a.u, (a.v + a.back) / 2, span / 8, a.v - a.back + 0.3, 9.24, artCeiling);
    if (a.glass) changed(a.u, a.v, a.w, 0.14, artCeiling, 0, a.yaw);
  }
  put(0, 0, 2 * foyer.half, 0.26, artCeiling, artFloor + 2.31);
  for (const sign of [-1, 1]) {
    put(sign * foyer.half, -0.55, 0.18, 1.2, artCeiling);
    put(
      (ramp.start + ramp.end) / 2,
      ramp.mid + (sign * ramp.w) / 2,
      ramp.end - ramp.start,
      0.065,
      2.05,
    );
  }
  const mid = (ramp.end - span) / 2,
    wide = -span - ramp.end;
  for (const v of [ramp.back, rampFront]) put(mid, v, wide, 0.085, 2.05);
  put(ramp.end, -0.01, 0.085, 1.9, 2.05);
  put(-span, (rampFront + 0.54) / 2, 0.085, rampFront - 0.54, 2.05);
  const edge = -span;
  changed(
    edge,
    (curvature(edge, earlier) + corner(edge)) / 2,
    0.28,
    curvature(edge, earlier) - corner(edge),
    artCeiling,
  );
  if (!earlier)
    changed(
      span,
      (corner(span) + curvature(span, earlier)) / 2,
      0.28,
      curvature(span, earlier) - corner(span),
      artCeiling,
    );
  changed(span, curvature(span, earlier) + 0.72, 0.14, 1.77, 2.05);
}

// The wings of the exhibition share an entrance and load as one visit.
// Limit the margin to the entrance side so that walking across the main
// square or visiting the dining rooms does not fetch these interiors.
const publicBlocks = wings.filter((w) => w[6] === "dorm" || w[6] === "wing");
export function nearbyHall(x: number, z: number, yaw?: number): Wing | "art" | undefined {
  if (x < -2 || x > 161 || z < -95 || z > 151) return;
  if (z > 31 && z < 77 && x < 53) return "art";
  if (z > 21 && z < 38) return;
  for (const w of publicBlocks) {
    const [name, u, v, width, depth] = w;
    const dx = Math.abs(x - u) - width / 2,
      dz = Math.abs(z - v) - depth / 2;
    if (dx < 0.49 && dz < 0.49) return w;
    if (name === "学生宿舍北楼") {
      if (Math.abs(x - u + width / 2) < 8 && Math.abs(z - 51) < 4) return w;
    } else if (w[6] === "wing") {
      const side = name === "图书馆" ? sideDoors.library : sideDoors.sizhen;
      // The aisle is already visible from the short side gallery. Keep
      // the longer north–south colonnade outside its loading zone.
      if (Math.abs(x - side.x) < 8.5 && Math.abs(z - side.z) < 2.25) return w;
      if (Math.abs(x - (name === "图书馆" ? librarySouth.x : u)) >= 9) continue;
      if (name === "图书馆") {
        if (z > v && dz < 8) return w;
      } else if (z < v) {
        // The wide photo is 10.8 m out. Farther back, the opening still
        // frames the exhibit at the 005 stop, but not when crossing the
        // square facing the clock tower. The original model has a door.
        if (dz < 11.5) return w;
        if (!originalPlan && yaw !== undefined && dz <= 25) {
          const toward = Math.sin(yaw) * (u - x) - Math.cos(yaw) * dz;
          if (toward > Math.cos(Math.PI / 6) * Math.hypot(u - x, dz)) return w;
        }
      }
    } else if (dx <= 0 && dz <= 6 && z < v) return w;
  }
}
