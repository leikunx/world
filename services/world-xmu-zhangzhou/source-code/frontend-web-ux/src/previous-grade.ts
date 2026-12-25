import { basketFoot, courts } from "./sports-sites";
import { colonnades } from "./gallery-links";
import { courtRoof, publicRoom, engineering, trade } from "./teaching-courts";
// Only fetched when a v1 position from the previous terrain has stopped
// being a valid foothold. These are the former corner heights (0.1 mm)
// on changed triangles, not a second terrain or any player's save.
import last from "../../../data/survey/grade-75.json";
import previous from "../../../data/survey/grade-70.json";
import { across, xMin, zMin, resolution, width } from "./land";
import { playerRadius, roofLevel, type Navigation } from "./navigation";
import { wings, toLocal, type Point } from "./survey";
import { terrace } from "./residential-sites";
import { section } from "./tunnel";

const former = new Map(previous.indices.map((index, i) => [index, previous.heights[i]! * 0.0001]));
const corners = new Map(last.indices.map((index, i) => [index, last.heights[i]! * 0.0001]));
const oldBank = new Set(last.bank);
function regraded(x: number, z: number) {
  const unit = (width * resolution) / across;
  const k = Math.floor((x - xMin) / unit) + (across + 1) * Math.floor((z - zMin) / unit);
  return (
    corners.has(k) ||
    corners.has(k + 1) ||
    corners.has(k + across + 1) ||
    corners.has(k + across + 2)
  );
}
function priorSurface(nav: Navigation, p: Point, legacy: boolean) {
  const step = (width * resolution) / across;
  const u = (p.x - xMin) / step,
    v = (p.z - zMin) / step;
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j;
  const k = i + (across + 1) * j;
  const value = (n: number) =>
    (legacy ? former.get(n) : undefined) ?? corners.get(n) ?? nav.land.heights[n]!;
  return a + b <= 1
    ? (1 - a - b) * value(k) + a * value(k + 1) + b * value(k + across + 1)
    : (a + b - 1) * value(k + across + 2) +
        (1 - a) * value(k + across + 1) +
        (1 - b) * value(k + 1);
}
// Previous library steps were straight 60 cm strips. The new ramps
// and extended landings replace both these steps and part of the apron.
function formerStair(x: number, z: number) {
  if (z > 25.9 || z < -0.65) return;
  if (z < 25.9 - 18 * 0.6) return Math.abs(x) <= 33 ? 3.06 : undefined;
  const k = Math.floor((25.9 - z) / 0.6);
  const half = Math.min(78, 63 + 1.4 * (25.9 - (k + 0.5) * 0.6 - 15)) / 2;
  if (Math.abs(x) <= half) return (Math.min(18, k + 1) * 3.06) / 18;
}
// The old four spectator rows were aligned to the previous centreline.
// Use the same closed/open tread edges as the published v2 scene.
function formerStand(x: number, z: number) {
  if (x <= -604 || x >= -524 || z <= 41 || z >= 59) return;
  const a = -0.085,
    c = Math.cos(a),
    s = Math.sin(a);
  const dx = x - (-564 - 36.9 * s),
    dz = z - (87.8 - 36.9 * c);
  if (Math.abs(dx * c - dz * s) > 35) return;
  const k = Math.floor((0.41 - (dx * s + dz * c)) / 0.82);
  if (k >= 0 && k < 4) return (k + 1) * 0.34;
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
    (p.groundRevision !== undefined && p.groundRevision !== 2) ||
    ![p.x, p.y, p.z, p.pitch, p.yaw, p.best].every(Number.isFinite) ||
    (p.mode !== "walk" && p.mode !== "bike") ||
    typeof p.dusk !== "boolean" ||
    typeof p.sound !== "boolean" ||
    !Array.isArray(p.stamps) ||
    !nav.land.contains(p)
  )
    return;
  const { x, z, y } = p;
  const legacy = p.groundRevision === undefined;
  // Changed corner heights extend beyond the visible footprint, e.g.
  // the interpolation from the upper flight back to the wooded slope.
  // On the fine subdivision or the new rails the coarse height may
  // be unchanged. Keep those bounded work areas in the recovery set.
  const college =
    (x >= -243 && x <= -167 && z >= -210 && z <= -113) ||
    (x >= 9 && x <= 86 && z >= -341 && z <= -260) ||
    (x >= 251 && x <= 312 && z >= -215 && z <= -146) ||
    (x >= 120 && x <= 230 && z >= -298 && z <= -181);
  const stair = Math.abs(x) <= 40.1 && z >= -1.5 && z < 26.5;
  // The old 028 roof used the generic gable formula. Retain the
  // horizontal position when safe, otherwise look on this stand only.
  const pool = wings.find((w) => w.kind === "pool")!;
  const shop = wings.find((w) => w.id === "north-store-1")!;
  // The six short Qinye wings previously used the same hipped roof
  // as the pool and market. Match only a valid landing on its old inset.
  const onOldRoof = (wing: typeof pool) => {
    const inner = toLocal(wing, p);
    if (Math.abs(inner.x) >= wing.w / 2 - 0.43 || Math.abs(inner.z) >= wing.d / 2 - 0.46)
      return false;
    const pitch = Math.min(
      1,
      (0.5 - Math.abs(inner.z) / (wing.d + 1.8)) / 0.487,
      (0.5 - Math.abs(inner.x) / (wing.w + 1.35)) / 0.17,
    );
    return Math.abs(y - wing.h - 0.27 - wing.rise * Math.max(0, pitch)) < 0.01;
  };
  // A roof save on a raised Nanguang terrace follows its own
  // envelope. Neither the neighbouring wing nor the street is a target.
  const formerRoof =
    [pool, shop, ...wings.filter((w) => w.id.startsWith("qinye-"))].find(onOldRoof) ??
    wings.find((w) => {
      const delta = terrace(w);
      if (!delta) return false;
      const q = toLocal(w, p);
      return (
        Math.abs(q.x) < w.w / 2 - 0.43 &&
        Math.abs(q.z) < w.d / 2 - 0.46 &&
        Math.abs(y + delta - roofLevel(w, x, z)) < 0.01
      );
    });
  const dining = wings.find((w) => w.id === "north-dining-1")!;
  const rear = toLocal(dining, p);
  // The mobile frame now includes the shoe visible in the photo.
  // Only the old ground-level strip occupied by its feet can migrate.
  const courtBase = courts.some((c) => {
    if (c.kind !== "basket" || Math.abs(c.z - z) > 2.6 || Math.abs(c.x - x) > 16) return false;
    const at = toLocal(c, p);
    return (
      Math.abs(Math.abs(at.x) - basketFoot.x) < basketFoot.width / 2 + playerRadius &&
      Math.abs(at.z) < basketFoot.depth / 2 + playerRadius
    );
  });
  const changed =
    !!formerRoof ||
    courtBase ||
    (rear.x > -3 && rear.x < 26.4 && rear.z < -10 && rear.z > -20) ||
    (x > 813 && x < 879 && z > -155 && z < -98) ||
    // A changed tree radius, hall post or return wall must actually
    // intersect the old pose. Also require its original height below.
    nav.displacedAt(x, z, y) ||
    stair ||
    (x > -649 && x < -474 && z > 27 && z < 147) ||
    (x >= -561 && x <= -478 && z >= -43 && z <= 26) ||
    colonnades.some(([a, b, t]) => x > a - 1.2 && x < b + 1.2 && Math.abs(z - t) < 2.71) ||
    college ||
    regraded(x, z) ||
    // Fine relief and the timber props at the Fengting fork can
    // change support within a formerly flat 6 m cell.
    (x >= 558 && x <= 586 && z >= -383 && z <= -368) ||
    (x >= -274 && x <= -148 && z >= -608 && z <= -470) ||
    (x >= 59 && x <= 67 && z >= -249 && z <= -237);
  if (!legacy && !changed) return;
  if (
    !(
      changed ||
      (x >= -1210 && x <= -760 && z >= -385 && z <= 88) ||
      (x >= -785 && x <= -240 && z >= -470 && z <= -160) ||
      (x >= -348 && x <= 858 && z >= -836 && z <= -100) ||
      // Both long verges now have fixed rows of trees, including Zhongqu
      // and the two boundary bends where older saves could be on a trunk.
      (x >= -1202 && x <= 1109 && z >= -101 && z <= 196 && (Math.abs(x) > 58 || z > 121))
    )
  )
    return;
  if (nav.land.water(x, z)) {
    const cell = Math.floor((x - xMin) / resolution) + width * Math.floor((z - zMin) / resolution);
    if (!oldBank.has(cell)) return;
  }
  const prior =
    legacy &&
    previous.roofs.find((w) => {
      const at = toLocal(w, p);
      return Math.abs(at.x) < w.w / 2 + 0.32 && Math.abs(at.z) < w.d / 2 + 0.29;
    });
  // These three occupied the full rectangular envelopes at v2. Only
  // accept the precise former support height inside the old roof inset.
  const collegeTop =
    college &&
    [publicRoom, engineering, trade].some((w) => {
      const at = toLocal(w, p);
      return (
        Math.abs(at.x) < w.w / 2 - 0.43 &&
        Math.abs(at.z) < w.d / 2 - 0.46 &&
        Math.abs(y - w.h - 0.19) < 0.01
      );
    });
  // Near the abutment the sloping wing used to rise above the
  // rectangular link. Recover that exact roof, even at its verge.
  const end = wings.find((w) => w.id === "public-1")!;
  const side = toLocal(end, p);
  const gable =
    college &&
    Math.abs(side.x) < end.w / 2 - 0.43 &&
    Math.abs(side.z) < end.d / 2 - 0.46 &&
    Math.abs(y - roofLevel(end, x, z)) < 0.01;
  if (prior) {
    const at = toLocal(prior, p);
    const t = Math.min(
      1,
      (0.5 - Math.abs(at.z) / (prior.d + 1.8)) / 0.487,
      (0.5 - Math.abs(at.x) / (prior.w + 1.35)) / 0.17,
    );
    const top = prior.h + (prior.rise ? 0.27 + prior.rise * Math.max(t, 0) : 0.19);
    if (Math.abs(y - top) > 0.01) return;
  } else if (
    !collegeTop &&
    !formerRoof &&
    !gable &&
    Math.abs(
      ((stair ? formerStair(x, z) : undefined) ??
        formerStand(x, z) ??
        priorSurface(nav, p, legacy)) - y,
    ) > 0.01
  )
    return;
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
      const roof = formerRoof
        ? roofLevel(formerRoof, tx, tz)
        : collegeTop
          ? courtRoof(tx, tz)
          : gable
            ? roofLevel(end, tx, tz)
            : undefined;
      if (collegeTop && roof === undefined) continue;
      const ground = nav.support(
        tx,
        tz,
        roof ?? (upper && section(tx, tz) ? 90 : land.elevation(tx, tz)),
        true,
      );
      if (
        ground === null ||
        ((formerRoof || collegeTop || gable) && ground !== roof) ||
        nav.support(tx, tz, ground) === null
      )
        continue;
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
      return JSON.stringify({ ...p, x: tx, z: tz, y: ground, groundRevision: 3 });
    }
  }
}
