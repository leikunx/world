import { arbor, bridge, offset, type Frame } from "./fixtures";
import type { Builder } from "./kit";
import { edition, revisedGround } from "./edition";
import { inside, pond } from "./site";

export const railOffset = 1.91;
export const railDepth = 0.24;
export const bridgeBays = 18;
export const bayWidth = (bridge.end - bridge.start) / bridgeBays;

// Only the middle of the approach crosses open water. The pond is a little
// wider on its south side. Both outer vaults end under the bank coping.
export const vaultLimits = [121.1, 125.6, 132.3, 137.8] as const;
export const approaches = [
  [bridge.start, vaultLimits[0]],
  [vaultLimits[3], bridge.end],
] as const;

export const pavilionStep = 0.146;
export const platformRadius = 3.85;
export const plinthRadius = 4.25;
const columnRadius = 2.89;
export const seatDepth = 0.61;
const seatTop = 1.17;
export const eighth = Math.PI / 8;
export const lintelRadius = columnRadius * Math.cos(eighth);
export const halfBay = columnRadius * Math.sin(eighth);
export const postWidth = 0.52;

// The two separate stone treads face the bridge approach. Keep their plan
// extents and estimate the rises between the path and the existing pavilion floor.
const entranceHalfWidth = 0.97;
const approachTop = 0.098;
const entranceRise = (2 * pavilionStep - approachTop) / 3;
const entranceTreads = [
  { back: 3.525, front: 3.885, top: 2 * pavilionStep - entranceRise, color: 0xcecabe },
  { back: 3.7875, front: 4.2005, top: approachTop + entranceRise, color: 0xb9b7ad },
];

export function pavilionEntrance(b: Builder) {
  for (const { back, front, top, color } of entranceTreads)
    b.add(
      "coping",
      color,
      arbor[0],
      0,
      arbor[1] + (back + front) / 2,
      2 * entranceHalfWidth,
      top,
      front - back,
      0,
      "stone",
    );
}

export function pavilionSurface(x: number, z: number) {
  const u = Math.abs(x - arbor[0]),
    v = Math.abs(z - arbor[1]);
  if (u > plinthRadius || v > plinthRadius) return;
  const r = Math.max(u, v, (u + v) * Math.SQRT1_2) / Math.cos(eighth);
  if (r <= platformRadius) return 2 * pavilionStep;
  if (u <= entranceHalfWidth && z >= arbor[1]) {
    const tread = entranceTreads.find(({ back, front }) => v >= back && v <= front);
    if (tread) return tread.top;
  }
  if (r <= plinthRadius) return pavilionStep;
}

function bays(count: 6 | 8) {
  const previous = count === 6;
  return Array.from({ length: count }, (_, i) => {
    const a = (i * Math.PI * 2) / count + (previous ? 0 : eighth);
    const yaw = Math.PI / 2 - a - Math.PI / count;
    const frame: Frame = [...arbor, yaw];
    const x = arbor[0] + columnRadius * Math.cos(a);
    const z = arbor[1] + columnRadius * Math.sin(a);
    // Keep the north-east route open. The current pavilion also opens directly onto the stairs.
    const seat =
      i === 1 || i === (previous ? 5 : 6) || (revisedGround && !previous && i === 5)
        ? undefined
        : {
            center: offset(frame, 0, previous ? 2.37 : lintelRadius - 0.14),
            width: previous ? 2.82 : 1.84,
            top: previous ? 0.78 : seatTop,
          };
    return { frame, x, z, seat };
  });
}
export const pavilionBays = bays(8);

type Solid = (
  x: number,
  z: number,
  w: number,
  d: number,
  hi: number,
  lo?: number,
  yaw?: number,
) => void;

function supports(plan: typeof pavilionBays, solid: Solid) {
  for (const { frame, x, z, seat } of plan) {
    solid(x, z, postWidth, postWidth, 4);
    if (seat) solid(...seat.center, seat.width, seatDepth, seat.top, 0, frame[2]);
  }
}

// The short wall in the school views runs from the north rail of the
// bridge to the bend below Chengde. The survey closes at pond[23] = pond[0].
export const parapetTop = 1.095;
// 071 · Follow the waterline on the east side to the opposite bridge
// shoulder. Both returns stop short of its rail. The mapped fork farther
// north is the path junction, not an inland extension of the stone wall.
export const waterfront = [20, 21, 22, 23, 1, 2, ...(edition ? [] : [3, 4, 5, 6])].map((index) => {
  const a = pond[index - 1]!,
    q = pond[index]!;
  const dx = q[0] - a[0],
    dz = q[1] - a[1];
  const start = index === 20 ? (bridge.z - 2.05 - a[1]) / dz : 0;
  const end = index === 6 ? (bridge.z - 2.05 - a[1]) / dz : 1;
  const mid = (start + end) / 2;
  const frame: Frame = [a[0] + dx * mid, a[1] + dz * mid, -Math.atan2(dz, dx)];
  const length = Math.hypot(dx, dz) * (end - start);
  return {
    index,
    frame,
    length,
    east: index >= 3 && index <= 6,
    panels: Math.max(1, Math.round(length / 2.1)),
  };
});

function parapet(solid: Solid, eastBank: Solid = solid) {
  for (const {
    frame: [x, z, yaw],
    length,
    east,
  } of waterfront)
    (east ? eastBank : solid)(x, z, length + 0.19, 0.285, parapetTop, 0, yaw);
}

export function lakeSolids(solid: Solid, eastBank: Solid = solid) {
  for (const s of [-1, 1])
    solid(
      (bridge.start + bridge.end) / 2,
      bridge.z + s * railOffset,
      bridge.end - bridge.start + 0.15,
      railDepth,
      2.5,
    );
  supports(pavilionBays, solid);
  parapet(solid, eastBank);
  solid(...arbor, 8.68, 7.52, 7.33, 3.17);
}

// Layout 5 had six pavilion columns, four lower benches and an unguarded
// shore. Ignore poses already inside those solids, the bridge rails or water.
export function returnToLake(
  x: number,
  z: number,
  feet: number,
  altitude: number,
  free: (x: number, z: number, h: number) => boolean,
) {
  if (feet + 1.8 > 3.17) return;
  let hit = false;
  const test: Solid = (u, v, w, d, hi, _lo, yaw = 0) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    if (
      feet < hi &&
      Math.abs((x - u) * c - (z - v) * s) < w / 2 + 0.31 &&
      Math.abs((x - u) * s + (z - v) * c) < d / 2 + 0.31
    )
      hit = true;
  };
  const r = Math.hypot(x - arbor[0], z - arbor[1]);
  if (r <= plinthRadius) {
    if (altitude && feet < (r < 3.78 ? 0.292 : 0.095)) return;
    supports(bays(6), test);
    if (hit) return;
    supports(pavilionBays, test);
    if (!hit) {
      // The old round floor test missed the corners and the outer step.
      const lift = (pavilionSurface(x, z) ?? 0) - feet;
      if (altitude && lift > 0 && free(x, z, altitude + lift + 0.01))
        return { x, z, altitude: altitude + lift + 0.01 };
      return;
    }
  } else {
    if (z > bridge.z - railOffset - railDepth / 2 - 0.31 || feet >= parapetTop) return;
    // clearAddition owns the newer east bank and rejects positions
    // inside the former planter. Only migrate the original rail here.
    parapet(test, () => {});
    if (!hit || inside(x, z, pond)) return;
  }
  for (let step = 1; step <= 15; step++) {
    for (let i = 0; i < 16; i++) {
      const u = x + step * 0.08 * Math.cos(i * eighth);
      const v = z + step * 0.08 * Math.sin(i * eighth);
      if (free(u, v, altitude)) return { x: u, z: v, altitude };
    }
  }
}

// Each sloping section is referenced by its top centre, so the deck and the
// rail panels can use the same pitch without introducing steps at the posts.
function section(a: number, b: number) {
  const h = bridge.top(b) - bridge.top(a);
  return {
    x: (a + b) / 2,
    y: (bridge.top(a) + bridge.top(b)) / 2,
    length: Math.hypot(b - a, h),
    roll: Math.atan2(h, b - a),
  };
}
export const deck = Array.from({ length: bridgeBays }, (_, i) =>
  section(bridge.start + i * bayWidth, bridge.start + (i + 1) * bayWidth),
);
export const vaults = vaultLimits.slice(1).map((end, i) => {
  const span = section(vaultLimits[i]!, end);
  // The Sculta arch springs 46% of the way up its bounding box.
  const height = (span.y - 0.065 - 0.06) / (0.54 * Math.cos(span.roll));
  return {
    ...span,
    height,
    center: span.x + (Math.sin(span.roll) * height) / 2,
    bottom: span.y - 0.065 - ((1 + Math.cos(span.roll)) * height) / 2,
  };
});

// The distant and detailed bridge use the same three open vaults and
// sloped abutments. Only the lining and facing stones need the close view.
export function bridgeBase(b: Builder) {
  const stone = 0x89867f,
    z = bridge.z;
  for (const [start, end] of approaches) {
    const step = (end - start) / 5;
    for (let j = 0; j < 5; j++) {
      const { x, y, roll, length } = section(start + step * j, start + step * (j + 1));
      b.add(
        "block",
        stone,
        x + (y * Math.sin(roll)) / 2,
        -0.064,
        z,
        length + 0.04,
        y,
        3.98,
        0,
        "stone",
        0,
        roll,
      );
    }
  }
  for (const { center, bottom, length, height, roll } of vaults)
    b.add("arch", stone, center, bottom, z, length + 0.015, height, 3.98, 0, "stone", 0, roll);
  for (const x of vaultLimits) b.box(stone, x, -0.07, z, 0.22, bridge.top(x), 3.97, 0, "stone");
}
