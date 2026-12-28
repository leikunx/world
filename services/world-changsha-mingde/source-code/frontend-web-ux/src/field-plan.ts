import { laterBend, revisedGround } from "./edition";
import { recessedEdges, apronBack, apronRise } from "./apron";
import { annexEarthRim, annexRim, annexStepRise } from "./annex-plan";
import { offset, track } from "./fixtures";
import { boundary, inside, type Point, type Place } from "./site";

// Track coordinates in metres. Keep the running lanes level. The court and the
// forecourt stay on the upper terrace. See not-code/terrain.md for the evidence.
export const drop = 3;
export const deckTop = 0.155;
export const pitchY = deckTop - drop;
export const rim: Point[] = [
  [-62.35, -78],
  [-29, -84],
  [0, -90.8],
  [29, -84],
  [49, -69],
  [49, 69.6],
  [22, 83],
  [0, 90.3],
  [-29, 84],
  [-62.35, 78],
];
export const basin = rim.map(([u, v]) => offset(track, u, v));
const fieldCos = Math.cos(track[2]);
const fieldSin = Math.sin(track[2]);
export const fieldCoords = (x: number, z: number): Point => {
  const dx = x - track[0];
  const dz = z - track[1];
  return [dx * fieldCos - dz * fieldSin, dx * fieldSin + dz * fieldCos];
};
export function inField(x: number, z: number) {
  return x < -53 && x > -174 && z >= -158 && z <= 28 && inside(x, z, basin);
}

// The field polygon is used to check tree clearance. The adjacent public
// apron is a separate space. Cut the two as one floor, without an interior wall.
// Preserve the former ground level in undated comparison layouts.
const apronStart = 7;
const annexApron = [...annexRim, ...apronBack];
const shoulder = basin[apronStart - 1]!;
const apronOutline = (edge: Point[]): Point[] => [
  shoulder,
  ...edge,
  ...basin.slice(apronStart).reverse(),
];
export const apronFill = apronOutline(annexApron);
export const excavation = [...basin.slice(0, apronStart), ...annexApron, basin[9]!];
const earthApron = [...annexEarthRim(shoulder, apronBack[0]!), ...apronBack];
export const earthExcavation = [...basin.slice(0, apronStart), ...earthApron, basin[9]!];
// Match the cut when the historical layouts fill this apron up to street level.
export const earthApronFill = apronOutline(earthApron);
const retaining = laterBend
  ? [...rim.slice(0, apronStart), ...annexApron.map(([x, z]) => fieldCoords(x, z)), rim[9]!]
  : rim;
export const lowerGround = (x: number, z: number) =>
  laterBend && x >= -173 && x <= -88 && z >= 11 && z <= 41 && inside(x, z, apronFill);
function apronLevel(x: number, z: number) {
  return pitchY + apronRise(x, z) + annexStepRise(x, z);
}
export function pitchSurface(x: number, z: number) {
  if (lowerGround(x, z)) return apronLevel(x, z);
  if (inField(x, z)) return pitchY + (laterBend ? apronRise(x, z) : 0);
}

// Break the district slabs around the sunken pitch. Keep each cut a little
// inside the outer perimeter so the Sculta ground conceals all the seams.
export function aroundField(
  left: number,
  top: number,
  right: number,
  bottom: number,
  rect: (x: number, z: number, w: number, d: number) => void,
) {
  function band(l: number, r: number, a: number, b: number) {
    rect((l + r) / 2, (a + b) / 2, r - l, b - a);
  }
  const cut = laterBend ? excavation : basin;
  const low = Math.floor(Math.min(...cut.map((p) => p[1]))) - 1,
    high = Math.ceil(Math.max(...cut.map((p) => p[1]))) + 1;
  band(left, right, top, low);
  band(left, right, high, bottom);
  function tile(z: number, end: number) {
    const across: number[] = [];
    cut.forEach(([x1, z1], i) => {
      const [x2, z2] = cut[(i + 1) % cut.length]!;
      if (z1 >= z - 0.02 && z1 <= end + 0.02) across.push(x1);
      for (const v of [z, end])
        if (z1 > v !== z2 > v) across.push(x1 + ((x2 - x1) * (v - z1)) / (z2 - z1));
    });
    if (!across.length) {
      band(left, right, z, end);
      return;
    }
    const west = Math.min(...across) - 0.08,
      east = Math.max(...across) + 0.08;
    // Subdivide only at the diagonal boundary. A coarse four-metre band
    // there leaves triangular gaps visible from the street.
    if (
      laterBend &&
      end > 10 &&
      end - z > 0.04 &&
      (!inside(west, end, boundary) || !inside(east, end, boundary))
    ) {
      const middle = (z + end) / 2;
      tile(z, middle);
      tile(middle, end);
      return;
    }
    band(left, west, z, end);
    band(east, right, z, end);
  }
  for (let z = low; z < high; z += 4) tile(z, Math.min(high, z + 4));
}

// Keep the surveyed connection to the courts. The aerial views show the
// shorter south stair turning towards the track from the same landing.
// Its tread, width and landing extension are estimates.
export const gateV = 60.3;
export const stairInner = 46.08;
export const stairOuter = 49;
export const stairHalf = 2.4;
export const midpoint = (stairInner + stairOuter) / 2;
export const northV = -64.3;
export const northHalf = 1.74;
export type Flight = {
  u: number;
  v: number;
  dx: number;
  dz: number;
  width: number;
  tread: number;
  rest: number;
};
const previousShortFlight: Flight = {
  u: midpoint,
  v: gateV + stairHalf,
  dx: 0,
  dz: -1,
  width: stairOuter - stairInner,
  tread: 0.31,
  rest: 0,
};
const southShortWidth = 2.65;
export const southShortStart = gateV + stairHalf;
export const southShortFlight: Flight = revisedGround
  ? {
      u: stairInner,
      v: southShortStart + southShortWidth / 2,
      dx: 1,
      dz: 0,
      width: southShortWidth,
      tread: 0.25,
      rest: 0,
    }
  : previousShortFlight;
export const southLandingStart = gateV - stairHalf;
export const southLandingEnd = southShortStart + (revisedGround ? southShortWidth : 0);
export const northFlight: Flight = {
  u: stairOuter,
  v: northV,
  dx: 1,
  dz: 0,
  width: 2 * northHalf,
  tread: 0.302,
  rest: 1.3,
};
export const flights: Flight[] = [
  {
    u: midpoint,
    v: southLandingStart,
    dx: 0,
    dz: 1,
    width: stairOuter - stairInner,
    tread: 0.31,
    rest: 1.84,
  },
  southShortFlight,
  northFlight,
];
export const riseCount = 20;
export const stepHeight = drop / riseCount;
export const stairTreadOverhang = 0.008;
export function lengthOf(f: Flight) {
  return f.tread * riseCount + f.rest;
}
export function stairs(f: Flight) {
  const a = [];
  for (let index = 0; index < riseCount; index++) {
    const back = index * f.tread + (index >= riseCount / 2 ? f.rest : 0);
    const len = f.tread + (index === riseCount / 2 - 1 ? f.rest : 0);
    const mid = back + len / 2;
    a.push({ u: f.u - f.dx * mid, v: f.v - f.dz * mid, len, y: deckTop - index * stepHeight });
  }
  return a;
}
export function onSouthLanding(u: number, v: number, previous = false) {
  return (
    u >= stairInner &&
    u <= stairOuter &&
    v >= southLandingStart &&
    v <= (previous ? southShortStart : southLandingEnd)
  );
}

function treadDistance(f: Flight, u: number, v: number, reach = 0) {
  const dist = (f.u - u) * f.dx + (f.v - v) * f.dz;
  if (
    dist < -reach ||
    dist >= lengthOf(f) + reach ||
    Math.abs((f.u - u) * f.dz - (f.v - v) * f.dx) > f.width / 2 + reach
  )
    return;
  return dist;
}

function treadIndex(f: Flight, dist: number) {
  const half = riseCount / 2;
  return dist < half * f.tread + f.rest
    ? Math.min(half - 1, Math.floor(dist / f.tread))
    : Math.floor((dist - f.rest) / f.tread);
}

// The walking boot can reach more than two consecutive treads. Lift it
// toward the next tread while it is still over the lower one, so crossing
// the vertical face does not introduce a jump in the ankle target.
const flightContacts = flights.map((f) => ({
  f,
  maximum: deckTop,
  riser: stepHeight,
  treadHalfWidth: f.width / 2 + stairTreadOverhang,
  treads: stairs(f).map(({ u, v, len, y }) => {
    const middle = (f.u - u) * f.dx + (f.v - v) * f.dz;
    return { from: middle - len / 2, to: middle + len / 2, y };
  }),
  project(x: number, z: number, out: { x: number; z: number }) {
    const dx = x - track[0];
    const dz = z - track[1];
    const u = f.u - (dx * fieldCos - dz * fieldSin);
    const v = f.v - (dx * fieldSin + dz * fieldCos);
    out.x = u * f.dx + v * f.dz;
    out.z = u * f.dz - v * f.dx;
  },
  height(x: number, z: number, ground: number, blend: number) {
    const [u, v] = fieldCoords(x, z);
    const dist = treadDistance(f, u, v);
    if (dist === undefined) return;
    const index = treadIndex(f, dist);
    if (ground !== deckTop - index * stepHeight) return;
    if (index === 0) return ground;
    const edge = index * f.tread + (index >= riseCount / 2 ? f.rest : 0);
    const t = Math.max(0, 1 - (dist - edge) / (f.tread / 2));
    return ground + blend * stepHeight * t * t * (3 - 2 * t);
  },
}));

export function fieldStairContact(x: number, z: number, reach = 0) {
  if (!revisedGround || x > -52 || x < -174 || z < -158 || z > 41) return;
  const [u, v] = fieldCoords(x, z);
  return flightContacts.find(({ f }) => treadDistance(f, u, v, reach) !== undefined);
}

export const terraceOuter = 54;

function flightSurface(f: Flight, u: number, v: number) {
  const distance = treadDistance(f, u, v);
  if (distance !== undefined) return deckTop - stepHeight * treadIndex(f, distance);
}

function northFieldHeight(x: number, z: number) {
  const [u, v] = fieldCoords(x, z);
  if (u >= stairOuter) return deckTop;
  return flightSurface(northFlight, u, v) ?? pitchY;
}

// This rectangle is inside the rim or on the east terrace and north of
// both south stair runs. Keep the edges outside the optimization unless
// every point in the boot's footprint belongs to this part of the field.
export function northFieldBootRegion(west: number, east: number, north: number, south: number) {
  if (west <= -147 || east > -52 || north < -158 || south >= 0) return;
  // The current field rotates clockwise by less than 90 degrees. Transform
  // the extremal corners and round the bounds out before choosing a tread.
  const [uMin] = fieldCoords(west, north);
  const [uMax] = fieldCoords(east, south);
  const [, vMin] = fieldCoords(east, north);
  const [, vMax] = fieldCoords(west, south);
  const margin = 1e-10;
  const lo = uMin - margin;
  const hi = uMax + margin;
  const front = vMin - margin;
  const back = vMax + margin;
  if (
    lo < rim[1]![0] ||
    hi >= terraceOuter ||
    front <= -69 ||
    back >= southLandingStart - lengthOf(flights[0]!)
  )
    return;
  if (lo >= stairOuter) return deckTop;
  const first = northFlight.u - hi;
  const last = northFlight.u - lo;
  const length = lengthOf(northFlight);
  if (
    hi < stairOuter &&
    (first >= length || front > northV + northHalf || back < northV - northHalf)
  )
    return pitchY;
  const topIndex = treadIndex(northFlight, Math.max(first, 0));
  const maximum = hi >= stairOuter ? deckTop : deckTop - stepHeight * topIndex;
  if (
    first >= 0 &&
    last < length &&
    front >= northV - northHalf &&
    back <= northV + northHalf &&
    topIndex === treadIndex(northFlight, last)
  )
    return maximum;
  return { maximum, height: northFieldHeight };
}

export function sportSurface(x: number, z: number, previousSouthStairs = false) {
  if (x > -52 || x < -174 || z < -158 || z > 41) return;
  if (lowerGround(x, z)) return apronLevel(x, z);
  const [u, v] = fieldCoords(x, z);
  if (u >= stairOuter && u < terraceOuter && Math.abs(v) < 69) return deckTop;
  if (!inside(u, v, rim)) return;
  if (onSouthLanding(u, v, previousSouthStairs)) return deckTop;
  for (const current of flights) {
    const f = previousSouthStairs && current === southShortFlight ? previousShortFlight : current;
    const height = flightSurface(f, u, v);
    if (height !== undefined) return height;
  }
  return pitchY + (laterBend ? apronRise(x, z) : 0);
}

export type Edge = (
  a: Point,
  b: Point,
  kind: "rim" | "side" | "landing" | "behindWall" | "annexWall",
) => void;
export function eachEdge(put: Edge) {
  retaining.forEach((p, i) => {
    const next = retaining[(i + 1) % retaining.length]!;
    // Walls and collision follow the annex facade instead of a railing.
    const apron = i - apronStart;
    if (laterBend && apron >= 0 && apron < annexRim.length + recessedEdges) {
      put(p, next, apron < annexRim.length ? "annexWall" : "behindWall");
      return;
    }
    if (i !== 4) {
      put(p, next, "rim");
      return;
    }
    put(p, [stairOuter, northV - northHalf], "rim");
    put([stairOuter, northV + northHalf], [stairOuter, gateV - stairHalf], "rim");
    put([stairOuter, gateV + stairHalf], next, "rim");
  });
  put([stairInner, southLandingStart], [stairInner, southShortStart], "landing");
  for (const f of flights) {
    if (revisedGround && f === southShortFlight) continue;
    for (const dir of [-1, 1]) {
      if (f.dz && dir * f.dz > 0) continue;
      const u = f.u + (dir * f.dz * f.width) / 2,
        v = f.v - (dir * f.dx * f.width) / 2;
      put([u, v], [u - f.dx * lengthOf(f), v - f.dz * lengthOf(f)], "side");
    }
  }
}

type TerraceSolid = (
  x: number,
  z: number,
  w: number,
  d: number,
  hi: number,
  lo: number,
  yaw: number,
) => void;

const southGuardWidth = 0.22;
const southGuardHeight = 0.95;

export function southStairGuards(put: TerraceSolid) {
  if (!revisedGround) return;
  const treads = stairs(southShortFlight);
  for (const v of [southShortStart, southLandingEnd])
    for (const { u, len, y } of treads) {
      const [x, z] = offset(track, u, v);
      put(x, z, len, southGuardWidth, y + southGuardHeight, pitchY - 0.2, track[2]);
    }
  const [x, z] = offset(track, midpoint, southLandingEnd);
  put(
    x,
    z,
    stairOuter - stairInner,
    southGuardWidth,
    deckTop + southGuardHeight,
    pitchY - 0.2,
    track[2],
  );
}

export function previousSouthStairGuard(put: TerraceSolid) {
  const run = lengthOf(previousShortFlight);
  const [x, z] = offset(track, stairInner, southShortStart + run / 2);
  put(x, z, run + 0.02, 0.22, 1.28, -3.12, track[2] - Math.PI / 2);
}

export function terraceSolids(solid: TerraceSolid, annex: TerraceSolid = solid) {
  eachEdge(([u, v], [s, t], kind) => {
    if (kind === "annexWall") return;
    const [a, b] = offset(track, u, v),
      [c, d] = offset(track, s, t);
    const shoulder = laterBend && u === rim[apronStart - 1]![0] && v === rim[apronStart - 1]![1];
    const put = shoulder ? annex : solid;
    put(
      (a + c) / 2,
      (b + d) / 2,
      Math.hypot(c - a, d - b) + 0.02,
      0.22,
      1.28,
      -3.12,
      -Math.atan2(d - b, c - a),
    );
  });
}

export const courtside: Place = {
  id: "basketball",
  name: "篮球场",
  x: -18.15,
  z: -46.15,
  heading: -43,
  pitch: -2,
  pin: [-25.46, 3.17, -57.74],
  zone: "west",
  note: "靠近红队，按 J 或点投篮。传球时点，队员接球就投。",
};
export const platform: Place = {
  id: "terrace",
  name: "体育馆西侧台阶",
  x: offset(track, 31, 60.3)[0],
  z: offset(track, 31, 60.3)[1],
  heading: 92.35,
  pitch: 2.8,
  pin: [...offsetPin()],
  zone: "west",
  note: revisedGround
    ? "北向长梯和西向短梯通往同一馆外平台。踏步数量和约 3 米的高差按照片估算。"
    : "面对高台，左右两道石阶都能通往馆外平台。踏步数量和约 3 米的高差按照片估算。",
};
function offsetPin(): [number, number, number] {
  const [x, z] = offset(track, midpoint, gateV);
  return [x, 1.7, z];
}

// Survey-aligned positions shared by the two Sculta exports and the walk.
// No renderer, texture or interior collision dependencies.
export const courtColumns = [-9, 9] as const;
export const courtRows = [-48, -16, 16, 48] as const;

// The north entrance faces the courts. All z values are in the campus frame,
// increasing from the bottom step towards the glass and the main hall.
export const gym = {
  x: -46.6,
  // Leave room between the current court apron and the foot of the stair.
  // Shorten the lower approach while keeping the upper flight and portal fixed.
  start: laterBend ? 4.3 : 3.4,
  lowerRun: laterBend ? 0.215 : 0.3,
  run: 0.3,
  rise: 0.14,
  base: 0.1,
  perFlight: 11,
  landing: laterBend ? 1.45 : 1.5,
  half: 12,
  cheek: 0.38,
  bed: 4.8,
  bedWidth: 2.4,
  door: 12.9,
  back: 20.25,
  frame: 8.96,
  span: 33.68,
  glass: 28.8,
  lintel: 10.92,
  height: 13.65,
  canopy: 9.28,
  shade: 7.02,
  fascia: 0.54,
  overhang: 22.8,
} as const;

const g = gym;
const flight = (g.perFlight - 1) * g.run;
export const upperStart = g.start + (g.perFlight - 1) * g.lowerRun + g.landing;
export const summit = upperStart + flight;
export const threshold = g.base + g.perFlight * 2 * g.rise;
function edge(i: number) {
  return i < g.perFlight ? g.start + i * g.lowerRun : upperStart + (i - g.perFlight) * g.run;
}
export const gymTreads = Array.from({ length: 2 * g.perFlight }, (_, i) => ({
  from: edge(i),
  to: i === 2 * g.perFlight - 1 ? g.door : edge(i + 1),
  top: g.base + (i + 1) * g.rise,
}));

// The two stairs rise away from the centre of the stand, parallel to the
// straight, then turn inwards on to a common deck. Heights are field-relative.
export const rostrum = {
  front: -46.66,
  inner: -49.16,
  rear: -59.6,
  edge: 15.4,
  foot: 2.55,
  run: 0.345,
  count: 22,
  rise: 0.155,
  start: 0.155,
} as const;
const r = rostrum;
export const deck = r.start + r.count * r.rise;
export const landing = r.foot + r.count * r.run;
export const standSteps = Array.from({ length: r.count }, (_, i) => ({
  v: r.foot + (i + 0.5) * r.run,
  y: r.start + (i + 1) * r.rise,
}));
