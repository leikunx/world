// Only fetched when a v1 position from the previous terrain has stopped
// being a valid foothold. These are the former corner heights (0.1 mm)
// on changed triangles, not a second terrain or any player's save.
import previous from "../../../data/survey/grade-70.json";
import { across, xMin, zMin, resolution, width } from "./land";
import type { Navigation } from "./navigation";
import { toLocal, type Point } from "./survey";
import { section } from "./tunnel";

const former = new Map(previous.indices.map((index, i) => [index, previous.heights[i]! * 0.0001]));
function priorSurface(nav: Navigation, p: Point) {
  const step = (width * resolution) / across;
  const u = (p.x - xMin) / step,
    v = (p.z - zMin) / step;
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j;
  const k = i + (across + 1) * j;
  const value = (n: number) => former.get(n) ?? nav.land.heights[n]!;
  return a + b <= 1
    ? (1 - a - b) * value(k) + a * value(k + 1) + b * value(k + across + 1)
    : (a + b - 1) * value(k + across + 2) +
        (1 - a) * value(k + across + 1) +
        (1 - b) * value(k + 1);
}
export function previousGrade(nav: Navigation, json: string) {
  let p;
  try {
    p = JSON.parse(json);
  } catch {
    return;
  }
  if (
    p?.v !== 1 ||
    p.groundRevision !== undefined ||
    ![p.x, p.y, p.z, p.pitch, p.yaw, p.best].every(Number.isFinite) ||
    (p.mode !== "walk" && p.mode !== "bike") ||
    typeof p.dusk !== "boolean" ||
    typeof p.sound !== "boolean" ||
    !Array.isArray(p.stamps) ||
    !nav.land.contains(p)
  )
    return;
  const { x, z, y } = p;
  if (
    !(
      (x >= -1210 && x <= -760 && z >= -385 && z <= 88) ||
      (x >= -785 && x <= -240 && z >= -470 && z <= -160) ||
      (x >= -348 && x <= 858 && z >= -836 && z <= -100) ||
      // Both long verges now have fixed rows of trees, including Zhongqu
      // and the two boundary bends where older saves could be on a trunk.
      (x >= -1202 && x <= 1109 && z >= -101 && z <= 196 && (Math.abs(x) > 58 || z > 121))
    )
  )
    return;
  if (nav.land.water(x, z)) return;
  const prior = previous.roofs.find((w) => {
    const at = toLocal(w, p);
    return Math.abs(at.x) < w.w / 2 + 0.32 && Math.abs(at.z) < w.d / 2 + 0.29;
  });
  // The only previously walkable roofs whose footprints have changed.
  if (prior) {
    const at = toLocal(prior, p);
    const t = Math.min(
      1,
      (0.5 - Math.abs(at.z) / (prior.d + 1.8)) / 0.487,
      (0.5 - Math.abs(at.x) / (prior.w + 1.35)) / 0.17,
    );
    const top = prior.h + (prior.rise ? 0.27 + prior.rise * Math.max(t, 0) : 0.19);
    if (Math.abs(y - top) > 0.01) return;
  } else if (Math.abs(priorSurface(nav, p) - y) > 0.01) return;
  // A formerly wooded hillside stays on the upper layer. Never drop a
  // player 20 m onto the newly cut road or choose a random nearby roof.
  const upper = section(x, z) && y > 3;
  for (let radius = 0; radius <= 15; radius += 0.75) {
    const n = Math.max(1, Math.ceil(radius * 7));
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n,
        tx = x + Math.sin(a) * radius,
        tz = z + Math.cos(a) * radius;
      const land = nav.land;
      if (land.water(tx, tz)) continue;
      const ground = nav.support(
        tx,
        tz,
        upper && section(tx, tz) ? 90 : land.elevation(tx, tz),
        true,
      );
      if (ground === null || nav.support(tx, tz, ground) === null) continue;
      if (
        ![0, 1, 2, 3].some(
          (k) =>
            nav.support(
              tx + Math.sin((k * Math.PI) / 2) * 0.3,
              tz + Math.cos((k * Math.PI) / 2) * 0.3,
              ground,
            ) !== null,
        )
      )
        continue;
      return JSON.stringify({ ...p, x: tx, z: tz, y: ground, groundRevision: 2 });
    }
  }
}
