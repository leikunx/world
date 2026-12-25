// Surface built from the same stations as 107/white.blend. In this
// local frame distance uphill is -Z and the shell opens toward -Z.
import dimensions from "../../../data/survey/amphitheatre.json";
import landing from "../../../data/survey/stage-landings.json";
import { local, toLocal, type Point, type Wing } from "./survey";

const { heading, start, pitch, count, half, rise, rows, divisions, upper, continuation } =
  dimensions;
export const audience = dimensions;
export function audienceFrame(stage: Point) {
  return { x: stage.x, z: stage.z, yaw: heading };
}
export function audienceGrade(side: number, up: number, old: number) {
  const r = Math.hypot(side, up);
  const finish = upper + pitch * continuation;
  if (up > finish + 22 || up <= 7) return old;
  if (up >= start + count * pitch - 3) {
    const phase = Math.max(0, Math.min(1, (finish + 22 - up) / 14, (38 - Math.abs(side)) / 24));
    const y = count * rise - 0.15 + Math.max(0, ((up - upper) * rise) / pitch);
    return old + (y - old) * phase * phase * (3 - 2 * phase);
  }
  if (r > 70) return old;
  const blend = Math.max(
    0,
    Math.min(1, (61 - r) / 13, (1.37 - Math.abs(Math.atan2(side, up))) / 0.32, (up - 7) / 3),
  );
  // The toe of the cut must lie below the first stair even with linear
  // interpolation across the surrounding 6 m terrain cells.
  const cut = Math.max(0, 1 - Math.abs(r - start) / 5.9) * 0.36;
  const grade = Math.min(count * rise, Math.max(0, ((r - start) * rise) / pitch - 0.074 - cut));
  return old + (grade - old) * blend;
}
export function seatingGrass(r: number) {
  return Math.max(0, Math.min(((r - start) * rise) / pitch - 0.063, count * rise - 0.04));
}
export function audienceLevel(x: number, z: number, stage: Wing) {
  if (Math.abs(x - stage.x) > 62 || Math.abs(z - stage.z) > 103) return;
  const at = toLocal(audienceFrame(stage), { x, z });
  const u = Math.abs(at.x),
    v = -at.z;
  if (u <= half && v >= upper && v < upper + pitch * continuation)
    return (count + 1 + Math.floor((v - upper) / pitch)) * rise + 0.008;
  if (v < 8 || v >= start + pitch * count) return;
  if (u <= half && v >= start) return (1 + Math.floor((v - start) / pitch)) * rise + 0.008;
  if (u <= half || u > 32 || v > 35) return;
  // The grass between two rows is real ground. Only the narrow slats,
  // including the outermost corner of each chord, provide a raised footrest.
  const angle = Math.atan2(u, v);
  if (angle > 1.051) return;
  const r = Math.hypot(u, v);
  for (const row of rows) {
    const [radius, begin, step, width, top] = row as [number, number, number, number, number];
    if (Math.abs(r - radius) > 0.31) continue;
    const k = Math.max(0, Math.min(divisions - 1, Math.floor((angle - begin) / step)));
    const t = begin + (k + 0.5) * step;
    if (
      Math.abs(u * Math.cos(t) - v * Math.sin(t)) <= width / 2 + 0.003 &&
      Math.abs(u * Math.sin(t) + v * Math.cos(t) - radius) <= 0.2775
    )
      return top;
  }
}

// The arcade and the two narrow bridges attach to the original stage
// datum, unlike the garden stair. Even below a bridge the lake stays wet.
export function stageLevel(x: number, z: number, stage: Wing) {
  if (Math.abs(x - stage.x) > 31 || Math.abs(z - stage.z) > 31) return;
  const p = toLocal(stage, { x, z });
  const u = Math.abs(p.x);
  if (
    u >= landing.inner &&
    u <= landing.outer &&
    Math.abs(p.z - landing.z) <= landing.width * 0.5
  ) {
    const phase = Math.max(0, (u - landing.slope) / (landing.outer - landing.slope));
    return landing.landing + (landing.bank - landing.landing) * phase;
  }
  if ((u / 16.12) ** 2 + (p.z / 11.84) ** 2 <= 1) return landing.deck;
}
type Obstacle = (
  x: number,
  z: number,
  w: number,
  d: number,
  high: number,
  low: number,
  yaw: number,
) => void;
export function stageSolids(p: Wing, add: Obstacle) {
  function block(x: number, z: number, w: number, d: number, y: number, base = 0, angle = 0) {
    const at = local(p, x, z);
    add(at.x, at.z, w, d, y, base, p.yaw + angle);
  }
  // music.py: front wall at -0.76, projecting acoustic screen,
  // turned end walls and closed cafe. The walks at each side remain open.
  block(0, 3.95, 26.8, 9.42, 6.42);
  block(0, -0.48, 11.42, 2.48, 9.61);
  block(0, 9.95, 16.04, 3.95, 6.39);
  const { z, width, outer, inner } = landing;
  for (const side of [-1, 1]) {
    block(14.41 * side, 1.22, 2.56, 6.42, 6.52);
    block(side * 11.95, -0.94, 1.79, 0.51, 6.19);
    block(side * 18.71, 0, 1.28, 1.55, 2.88);
    for (const edge of [-1, 1]) {
      const v = z + edge * (width / 2 - 0.055);
      block((side * (inner + outer)) / 2, v, outer - inner + 0.06, 0.09, landing.landing + 1.04);
    }
  }
  // The ribs converge at the two shared bearings. Shorten the strips
  // near those feet; the approach bridges pass to the audience side.
  for (let i = -18; i <= 18; i++) {
    const x = Math.abs(i) + 0.5;
    const cos = Math.sqrt(1 - (x / 18.71) ** 2);
    block(
      i,
      0,
      1.01,
      18.84 * cos + 0.28,
      1.01 + 14.11 * Math.sqrt(1 - (Math.max(0, x - 1) / 18.71) ** 2),
      0.55 + 10.39 * cos,
    );
  }
  for (const q of stageRail()) block(q.x, q.z, q.length, 0.093, 1.83, 1.43, q.yaw);
}
export const archStations = [
  [-0.5, 1, 0.84],
  [-0.28, 0.998, 0.96],
  [0, 0.979, 1],
  [0.32, 0.927, 0.954],
  [0.5, 0.843, 0.82],
] as const;
export function* stageRail() {
  for (let j = -23; j < 23; j++) {
    // The spans ending at the two bridge entrances have no cross-rail.
    if (Math.abs(j + 0.5) > 15.99 && Math.abs(j + 0.5) < 20.01) continue;
    const a = (j * Math.PI) / 46,
      b = ((j + 1) * Math.PI) / 46;
    const x = 16.07 * Math.sin(a),
      z = -11.78 * Math.cos(a);
    const dx = 16.07 * Math.sin(b) - x,
      dz = -11.78 * Math.cos(b) - z;
    yield {
      fromX: x,
      fromZ: z,
      x: x + dx / 2,
      z: z + dz / 2,
      yaw: Math.atan2(-dz, dx),
      length: Math.hypot(dx, dz) + 0.02,
    };
  }
}
