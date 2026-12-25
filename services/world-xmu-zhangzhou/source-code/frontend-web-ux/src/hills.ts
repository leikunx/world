import { local, toLocal, wings, type Pose } from "./survey";
import range from "../../../data/survey/range.json";
import summit from "../../../data/survey/summit.json";

// 033. Radial sections exported from the white model. The support
// surface and the chair, divider and pier solids use the same transforms.
export const practice = wings.find((w) => w.id === "golf")!;
export const rangeBlocks = range;
export const pavilionBlocks = summit;
export const pavilion = { x: -413, z: -87, yaw: Math.PI / 2 + 0.242 };
export const stair = {
  top: 6,
  flight: 8.5,
  count: 12,
  steps: 14,
  tread: 0.456,
  rise: 0.158,
  width: 4.74,
};
export const base = stair.top + stair.count * stair.flight;
export const upperApron = (stair.count - 1) * stair.steps * stair.rise;
export const summitHeight = upperApron + 6 * stair.rise;
export const flights = Array.from({ length: stair.count }, (_, i) => {
  const last = i === stair.count - 1;
  const start = last ? stair.top + 6 * stair.tread : base - i * stair.flight;
  const steps = last ? 6 : stair.steps;
  const bottom = i * stair.steps * stair.rise;
  return {
    start,
    steps,
    bottom,
    stop: start - steps * stair.tread,
    top: bottom + steps * stair.rise,
  };
});
const grade = (t: number) => Math.max(0, Math.min(1, t));
const blend = (value: number) => {
  const t = grade(value);
  return t * t * (3 - 2 * t);
};
export function stairLevel(z: number) {
  if (z < stair.top) return summitHeight;
  if (z >= base) return 0;
  const up = base - z,
    flight = Math.floor(up / stair.flight);
  if (flight === stair.count - 1)
    return upperApron + Math.max(0, 6 - Math.floor((z - stair.top) / stair.tread)) * stair.rise;
  const step = Math.min(stair.steps, 1 + Math.floor((up - flight * stair.flight) / stair.tread));
  return (flight * stair.steps + step) * stair.rise;
}
export function hillTrail(x: number, z: number) {
  if (x < -430 || x > -290 || z < -140 || z > -70) return;
  const p = toLocal(pavilion, { x, z });
  if (Math.abs(p.x) <= 7.55 && Math.abs(p.z) <= 6) return summitHeight;
  if (Math.abs(p.x) <= 7.55 && p.z > stair.top && p.z <= stair.top + stair.flight) {
    if (p.z > stair.top + 6 * stair.tread) return upperApron;
    if (Math.abs(p.x) > stair.width / 2 + 0.09) return summitHeight;
  }
  if (p.z >= stair.top && p.z <= base && Math.abs(p.x) <= stair.width / 2 + 0.09)
    return stairLevel(p.z);
}
// Interpolated terrain stays just below the treads and the forecourt.
// Avoid a second ground plane cutting across the upper steps.
export function shoulder(x: number, z: number, h: number) {
  if (x < -471 || x > -248 || z < -168 || z > -32) return h;
  const p = toLocal(pavilion, { x, z });
  const clearance = Math.max(Math.abs(p.x) - (p.z < 13 ? 14 : 9), -p.z - 13, p.z - 166);
  const surface =
    p.z < 0
      ? summitHeight
      : Math.min(upperApron, ((base - p.z) * stair.steps * stair.rise) / stair.flight);
  const target = Math.max(0, surface - (p.z < 0 ? 0.12 : 0.47)) * blend((base - p.z - 4) / 8);
  return target + (h - target) * blend(clearance / 25);
}
export function keepOpen(x: number, z: number) {
  if (z > -712 && z < -542 && x > -194 && x < 55) {
    const limit = -162 + Math.max(0, z + 598) * 0.44 + Math.max(0, -z - 661) * 0.71;
    if (x > limit && z > -705 && z < Math.min(-593, -608 + Math.max(0, -x - 47) * 0.19))
      return true;
    if (x > limit && x < -62 && z < -596 + 0.59 * (-x - 70)) return true;
  }
  if (x < -435 || x > -242 || z < -146 || z > -65) return false;
  const p = toLocal(pavilion, { x, z });
  return Math.abs(p.x) < (p.z < 10 ? 14 : 10) && p.z >= -14 && p.z < 166;
}
export function rangeFloor(x: number, z: number) {
  if (x < 6 || x > 58 || z < -709 || z > -607) return;
  const p = toLocal(practice, { x, z });
  const r = Math.hypot(p.x, 109 - p.z);
  if (r < 103.177 || r > 114.83 || Math.abs(Math.atan2(p.x, 109 - p.z)) > 0.388) return;
  if (
    r < 106.21 &&
    r > 103.77 &&
    Math.abs(Math.abs((Math.atan2(p.x, 109 - p.z) * 109) % 3.52) - 1.76) < 0.94
  )
    return 0.22;
  return r < 108.39 ? 0.174 : 0.16;
}

export type AddSolid = (
  x: number,
  z: number,
  w: number,
  d: number,
  top: number,
  bottom?: number,
  yaw?: number,
) => void;
export function hillSolids(add: AddSolid) {
  function block(p: Pose, level: number, a: number[]) {
    const q = local(p, a[0]!, a[2]!);
    add(
      q.x,
      q.z,
      a[3]!,
      a[5]!,
      level + a[1]! + a[4]! * 0.5,
      level + a[1]! - a[4]! * 0.5,
      p.yaw + a[6]!,
    );
  }
  for (const group of [
    range.bluecap0,
    range.stucco0,
    range.canopy0,
    range.screen0,
    range.canopy1,
    range.stone0,
    range.steel1,
  ])
    for (const a of group) if (a[1]! + a[4]! * 0.5 > 0.28) block(practice, 0, a);
  for (const a of Object.values(summit).flat()) block(pavilion, summitHeight, a);
  for (const side of [-1, 1]) {
    const sideWall = local(pavilion, side * 7.33, 11.62);
    add(sideWall.x, sideWall.z, 0.49, 5.82, upperApron + 0.58, upperApron - 0.71, pavilion.yaw);
    for (let i = 0; i < stair.count - 1; i++) {
      const z = base - (i + 0.5) * stair.flight;
      const q = local(pavilion, side * (stair.width / 2 + 0.195), z);
      const y = i * stair.steps * stair.rise;
      add(
        q.x,
        q.z,
        0.43,
        stair.flight + 0.035,
        y + stair.steps * stair.rise + 0.81,
        Math.max(0, y - 1.32),
        pavilion.yaw,
      );
    }
    const cheek = local(pavilion, side * (stair.width / 2 + 0.195), 7.368);
    add(cheek.x, cheek.z, 0.43, 2.74, summitHeight + 0.801, upperApron - 0.71, pavilion.yaw);
    for (const lamp of trailLights(side)) add(lamp.x, lamp.z, 0.29, 0.29, lamp.y + 3.83, lamp.y);
  }
}
export function trailLights(side: number) {
  return Array.from({ length: stair.count + 1 }, (_, i) => {
    const z = base - i * stair.flight;
    const lateral = i >= stair.count - 1 ? 6.765 : 3.43;
    return {
      ...local(pavilion, side * lateral, z),
      y: i === stair.count ? summitHeight : i * stair.steps * stair.rise,
      zLocal: z,
      lateral,
    };
  });
}

// J21-06 shows a gentle fairway with the steep slopes beyond the tree
// line. Bring the whole hitting front to grade before the gradual climb.
// Never raise a road, building pad, or bank that was pinned to zero.
export function fairway(x: number, z: number, y: number) {
  if (!y || x < -205 || x > 74 || z < -747 || z > -540) return y;
  const side = Math.max(-x - 160, x - 46, -z - 700, z + 610 - 0.37 * Math.max(0, -x - 58));
  const grade = blend((-x - 8) / 165) * 8.6;
  return Math.min(y, grade + (y - grade) * blend(side / 27));
}
