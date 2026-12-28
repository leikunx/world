import { revisedGround } from "./edition";
import { clear, unobstructed } from "./path";
import { gallery } from "./gallery-plan";
import { canStand, type State } from "./navigation";
import {
  bridgeAt,
  chengdeEntry,
  chengSouth,
  classAt,
  eastLink,
  eastLinkAt,
  onStairs,
  rearGalleryLane,
  schoolBridge,
  schoolDoors,
  storey,
  walkingWing,
} from "./school-plan";
import { deskPlan, type Room } from "./desk-plan";
import type { Point, Place } from "./site";

const length = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// Doors have narrower clearance than the outdoor metre grid. Connect
// aisle centres, thresholds, open bays and landings on just this floor.
function sameFloor(initial: Point, destination: Point, via: Point[], rise: number) {
  const nodes = [initial, destination, ...via.filter((v) => canStand(v[0], v[1], rise))];
  const costs = nodes.map(() => Infinity),
    from = nodes.map(() => -1);
  const complete = new Set<number>();
  costs[0] = 0;
  while (true) {
    let j = -1;
    for (let i = 0; i < nodes.length; i++) {
      if (!complete.has(i) && costs[i]! < (costs[j] ?? Infinity)) j = i;
    }
    if (j < 0) return;
    if (j === 1) break;
    complete.add(j);
    const a = nodes[j]!;
    for (const [i, b] of nodes.entries()) {
      if (complete.has(i)) continue;
      const d = length(a, b);
      if (costs[j]! + d >= costs[i]!) continue;
      const n = Math.ceil(d / 0.078);
      let clear = true;
      for (let k = 1; k <= n; k++) {
        if (!canStand(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, rise)) {
          clear = false;
          break;
        }
      }
      if (clear && unobstructed(a, b, rise, gallery.floor)) {
        costs[i] = costs[j]! + d;
        from[i] = j;
      }
    }
  }
  const path: Point[] = [];
  for (let i = 1; i > 0; i = from[i]!) path.unshift(nodes[i]!);
  return path;
}

function roomNodes(via: Point[], r: Room, lane: number, z: number) {
  const [l, h] = schoolDoors(r);
  const plan = deskPlan(r);
  // A sight line to a door from the last desk is often diagonal.
  // Include a straight segment through both reveals.
  for (const dx of [l, h]) via.push([dx, r.front + 0.59], [dx, r.front - 0.49], [dx, lane]);
  const banks = plan.banks.slice().sort((a, b) => a.z - b.z);
  for (const dx of [r.left + 1.94, h]) {
    for (const dz of [r.front + 0.59, plan.center, r.back - 0.59, z]) via.push([dx, dz]);
    for (let i = 1; i < banks.length; i++) via.push([dx, (banks[i]!.z + banks[i - 1]!.z) / 2]);
  }
}

// Nearby rooms share a gallery. Route through their own doors before
// considering a return to the stair landing, which can be many bays away.
export function acrossGallery(st: State, target: Place) {
  if (target.id !== "classroom" || target.rise !== st.rise) return;
  const { x, z, rise } = st;
  const wing = walkingWing(x, z, rise);
  if (!wing || onStairs(wing, x, z)) return;
  const dest = classAt(wing, target.x, target.z, rise);
  if (!dest) return;
  const start = classAt(wing, x, z, rise);
  const lane = wing.face + 1.27;
  const via: Point[] = [
    [x, lane],
    [target.x, lane],
    [wing.stair.up, lane],
    [wing.stair.down, lane],
    [wing.stair.down, wing.front],
  ];
  if (!rise) {
    for (const passage of wing.passages)
      via.push([passage.a + 1.02, lane], [passage.b - 1.02, lane]);
  }
  if (start) roomNodes(via, start, lane, z);
  if (dest !== start) roomNodes(via, dest, lane, target.z);
  return sameFloor([x, z], [target.x, target.z], via, rise);
}

export function exitRoute(st: State): Point[] | undefined {
  const { x, z, rise } = st;
  // The metre grid misses the narrow ramp. Join it at the shared landing.
  const { divider, east, foot, upperFoot, landing } = chengdeEntry;
  const rampFoot = revisedGround ? upperFoot : foot;
  if (!rise && x > divider && x < east && z > landing && z < rampFoot + 0.31) {
    const start: Point = [x, z];
    const straight: Point = [x, landing];
    if (!revisedGround || clear(start, straight)) return [straight];
    // Move into the middle of the ramp before passing the porch post.
    const middle = (divider + east) / 2;
    const turn: Point = [middle, z];
    const end: Point = [middle, landing];
    if (clear(start, turn) && clear(turn, end)) return [turn, end];
  }
  const bridge = bridgeAt(x, z);
  const wing = walkingWing(x, z, rise) ?? (bridge ? chengSouth : undefined);
  if (!wing) return [];
  const s = wing.stair,
    lane = wing.face + 1.27;
  const r = classAt(wing, x, z, rise);
  if (rise === 0 && !r) return [];
  const path: Point[] = [];
  const k = Math.floor(rise / storey + 1e-7);
  // When starting halfway up, finish the part of the descent below us.
  if (onStairs(wing, x, z)) {
    if (z >= s.turn || x > s.x) {
      path.push([x, s.landing], [s.up, s.landing]);
    }
    path.push([s.up, lane]);
  } else {
    const via: Point[] = [
      [x, lane],
      [s.up, lane],
      [s.down, wing.front],
    ];
    if (bridge) {
      const span = eastLinkAt(x, z) ? eastLink : schoolBridge;
      const inset = Math.min(2, (span.right - span.left) / 3);
      for (const j of [span.left + inset, span.right - inset])
        via.push([j, z], [j, lane], [j, span.south - 1]);
    }
    const rearLane = rearGalleryLane(wing, k);
    if (wing.rearWalk) via.push([x, rearLane]);
    for (const link of wing.passages) {
      if (k > 0 && link.type === "under") continue;
      for (const u of [link.a + 1.02, link.b - 1.02]) {
        via.push([u, lane], [u, rearLane], [u, z]);
      }
    }
    if (r) roomNodes(via, r, lane, z);
    const route = sameFloor([x, z], [s.down, lane], via, rise);
    if (!route) return;
    path.push(...route);
  }
  for (let j = k; j > 0; j--) {
    if (path.at(-1)?.[0] !== s.down) path.push([s.down, lane]);
    path.push([s.down, s.landing], [s.up, s.landing], [s.up, lane]);
  }
  return path;
}
