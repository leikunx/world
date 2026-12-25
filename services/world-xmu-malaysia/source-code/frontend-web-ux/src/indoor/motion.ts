import type { Layout, Position, Level, Obstacle } from "./layout";
export const radius = 0.28;
const skin = 0.0001;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
function axes(item: Level | Obstacle, x: number, z: number) {
  const u = x - item.x,
    v = z - item.z;
  const c = Math.cos(item.yaw),
    s = Math.sin(item.yaw);
  return [Math.abs(u * c - v * s) - item.w / 2, Math.abs(v * c + u * s) - item.d / 2] as const;
}
function support(scene: Layout, x: number, z: number, current: number) {
  let highest = -Infinity;
  for (const l of scene.levels) {
    if (l.y > current + 0.215 || l.y <= highest) continue;
    const [u, v] = axes(l, x, z);
    if (u <= skin && v <= skin) highest = l.y;
  }
  return highest;
}
export function accessible(scene: Layout, x: number, z: number, current = 0) {
  const y = support(scene, x, z, current);
  if (!Number.isFinite(y) || current - y > 0.24) return null;
  for (const a of scene.stops) {
    if (a.bottom >= y + 1.79 || a.top <= y + 0.03) continue;
    if (a.round) {
      if (Math.hypot(a.x - x, a.z - z) < a.w / 2 + radius - skin) return null;
    } else {
      const [u, v] = axes(a, x, z);
      if (u >= radius || v >= radius) continue;
      if (Math.max(0, u) ** 2 + Math.max(0, v) ** 2 < (radius - skin) ** 2) return null;
    }
  }
  return y;
}
export type Location = Position & { floor: number };
export function restorePose(scene: Layout, encoded: string | null): Location | undefined {
  try {
    const p = JSON.parse(encoded ?? "null");
    if (
      !p ||
      p.id !== scene.id ||
      ![p.x, p.z, p.floor, p.yaw, p.pitch].every(Number.isFinite) ||
      Math.abs(p.pitch) > 1.46 ||
      Math.abs(p.yaw) > Math.PI + skin
    )
      return;
    const floor = accessible(scene, p.x, p.z, p.floor);
    if (floor === null || floor !== p.floor) return;
    return { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch, floor };
  } catch {
    return;
  }
}
export function turn(p: Position, yaw: number, pitch: number) {
  p.yaw = Math.atan2(Math.sin(p.yaw + yaw), Math.cos(p.yaw + yaw));
  p.pitch = clamp(p.pitch + pitch, -1.46, 1.46);
}
export function spawn(scene: Layout, index = 0): Location {
  const start =
    (index === 0 ? scene.walkStart : scene.alternateEntries?.[index - 1]) ?? scene.stations[index];
  if (!start) throw Error("Missing room station " + scene.id);
  const { x, z, pitch, yaw } = start;
  const floor = accessible(scene, x, z, start.floor);
  if (floor !== start.floor) throw Error("Obstructed station " + scene.id + " #" + index);
  const p = { x, z, yaw, pitch, floor };
  turn(p, 0, 0);
  return p;
}
// A portrait display cuts off the sides of the desktop view. Keep the
// surveyed sight line and the visitor's saved bearing independent.
export function entryPose(scene: Layout, index: number, width: number, height: number): Location {
  const pose = spawn(scene, index);
  if (index === 0 && width > 0 && width < height && scene.portraitArrival)
    Object.assign(pose, scene.portraitArrival);
  return pose;
}

export function advance(
  scene: Layout,
  p: Location,
  forward: number,
  right: number,
  seconds: number,
  fast = false,
) {
  const norm = Math.hypot(forward, right);
  if (norm < 0.001 || seconds <= 0) return false;
  const scale = ((fast ? 3.75 : 1.85) * Math.min(0.12, seconds)) / Math.max(1, norm);
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  const parts = Math.max(1, Math.ceil((norm * scale) / 0.035));
  const dx = ((right * c - forward * s) * scale) / parts,
    dz = ((-right * s - forward * c) * scale) / parts;
  const startX = p.x,
    startZ = p.z;
  const take = (x: number, z: number) => {
    const floor = accessible(scene, x, z, p.floor);
    if (floor === null) return false;
    Object.assign(p, { x, z, floor });
    return true;
  };
  for (let i = 0; i < parts; i++) {
    if (take(p.x + dx, p.z + dz)) continue;
    // At a circular footing the two world axes aren't tangents. Trying
    // them independently can drag a walker around a post even on a
    // nearly radial approach, or leave a grazing approach stuck.
    const strike = scene.stops.find(
      (b) =>
        b.round &&
        b.bottom < p.floor + 1.79 &&
        b.top > p.floor + 0.03 &&
        Math.hypot(p.x + dx - b.x, p.z + dz - b.z) < b.w / 2 + radius - skin,
    );
    if (strike) {
      const u = p.x - strike.x,
        v = p.z - strike.z;
      const distance = Math.hypot(u, v);
      if (distance < skin) break;
      const tx = -v / distance,
        tz = u / distance;
      const slide = dx * tx + dz * tz;
      // A push within 35° of the normal should hold at the footing.
      // Recheck support and every other obstacle even when sliding.
      if (Math.abs(slide) <= Math.hypot(dx, dz) * Math.sin((35 * Math.PI) / 180)) break;
      if (!take(p.x + tx * slide, p.z + tz * slide)) break;
      continue;
    }
    if (Math.abs(dx) > 0.05 * Math.abs(dz)) take(p.x + dx, p.z);
    if (Math.abs(dz) > 0.05 * Math.abs(dx)) take(p.x, p.z + dz);
  }
  return Math.hypot(startX - p.x, startZ - p.z) > skin;
}
