import site from "../../../data/survey/foothills.json";
import gazebo from "../../../data/survey/jingxian-gazebo.json";
import type { AddSolid } from "./hills";
import { local, wings, type Pose } from "./survey";

// Three separate volumes stand on the garden shown as 44 in the campus
// plan. The elevation prototype is not assigned a real building number.
export const towers = site.courts.map(([x, z, w, d, yaw]) => ({
  x: x!,
  z: z!,
  w: w!,
  d: d!,
  yaw: yaw!,
}));
export const common = { x: -1034, z: -88.5, yaw: 0 };
export const gardenGate = { x: -946.16, z: -24, yaw: -1.701 };
export const treeWells = [
  [-1042.1, -91.41],
  [-1040.4, -96.11],
  [-1033.5, -97.7],
  [-1027.71, -94.6],
  [-1026.5, -86.7],
  [-1037.81, -80.8],
].map(([x, z]) => ({ x: x!, z: z!, yaw: 0 }));
export const school = wings.find((w) => w.id === "nursery-3")!;
export const shelterParts = gazebo;
export function terraceLevel(x: number, z: number) {
  if (
    x < -1028 &&
    x > -1040 &&
    z < -82 &&
    z > -95 &&
    Math.hypot(x - common.x, z - common.z) <= 4.917
  )
    return 0.168;
}

function connect(nodes: number[][]) {
  return nodes.slice(1).map(([x, z], i) => {
    const a = nodes[i]!,
      dx = x! - a[0]!,
      dz = z! - a[1]!;
    return { x: x! - dx * 0.5, z: z! - dz * 0.5, w: Math.hypot(dx, dz), yaw: Math.atan2(-dz, dx) };
  });
}
const corner = (s: number) => {
  const p = local(gardenGate, s * 6.19, 0);
  return [p.x, p.z];
};
export const gardenWall = connect([
  corner(1),
  [-948.97, -3],
  [-951.48, 13],
  [-946, 17],
  [-904, 28],
  [-876, 37.7],
  [-869, 34.98],
  [-853.6, 16.27],
  [-853.3, 10],
  [-864.7, -1.21],
  [-912.33, -43.72],
  [-929.21, -59],
  [-939, -55.24],
  [-942.47, -49.25],
  corner(-1),
]);

// Keep the public elevation's shallow curved galleries independent from
// the gate and boundary wall. The coloured ribbons in the ceremony photo
// were temporary, so the underlying cream fascia is left exposed.
const arc: number[][] = [];
for (let i = 0; i <= 32; i++) {
  const u = i / 32,
    x = (u - 0.5) * school.w,
    z =
      school.d / 2 +
      1.28 +
      2.36 * Math.sin(u * Math.PI * 2 + 0.34) ** 2 -
      0.79 * Math.sin(u * Math.PI * 3);
  const p = local(school, x, z);
  arc.push([p.x, p.z]);
}
export const galleries = connect(arc);
export const gatePosts = galleries.filter((_, i) => i % 4 === 0).map((p) => local(p, 0, -0.39));

export function gardenSolids(add: AddSolid) {
  for (const t of towers) {
    add(t.x, t.z, t.w + 0.18, 12.82, 49.59, 0, t.yaw);
    for (const u of [-15.5, -8.88, 8.88, 15.5]) {
      const q = local(t, (u * t.w) / 46, 0);
      add(q.x, q.z, (4.92 * t.w) / 46, 14.904, 49.28, 0, t.yaw);
    }
    for (const side of [-1, 1]) {
      const q = local(t, (side * 11.26 * t.w) / 46, 0);
      add(q.x, q.z, (20.41 * t.w) / 46, 11.73, 53.7, 49.5, t.yaw);
    }
  }
  for (const p of treeWells) add(p.x, p.z, 1.88, 1.88, 0.61);
  for (const p of gardenWall) add(p.x, p.z, p.w + 0.16, 0.41, 2.13, 0, p.yaw);
  add(gardenGate.x, gardenGate.z, 12.84, 0.62, 1.67, 0, gardenGate.yaw);
  const booth = local(gardenGate, -4.52, 0);
  add(booth.x, booth.z, 3.71, 0.77, 2.94, 0, gardenGate.yaw);
  for (const x of [-6.21, -3.01, 3.01, 6.21]) {
    const q = local(gardenGate, x, 0);
    add(q.x, q.z, 0.48, 0.48, 2.59, 0, gardenGate.yaw);
  }
  for (const q of gatePosts) add(q.x, q.z, 0.34, 0.34, 11.48, 0, school.yaw);
  for (const p of galleries)
    for (const top of [3.86, 7.66, 11.51]) {
      const q = local(p, 0, -1.07);
      add(q.x, q.z, p.w + 0.19, 2.41, top + 0.62, top - 0.4, p.yaw);
    }
  for (const [key, pieces] of Object.entries(gazebo)) {
    if (key === "rounddeck0" || key === "hexroof0") continue;
    for (const a of pieces) {
      const p = local(common, a[0]!, a[2]!);
      add(p.x, p.z, a[3]!, a[5]!, a[1]! + a[4]! / 2, a[1]! - a[4]! / 2, a[6]!);
    }
  }
  for (let i = 0; i < 6; i++) {
    const d = 6.9 * (1 - i / 6);
    add(common.x, common.z, d * 0.867, d, 3.51 + i * 0.284, 3.172 + i * 0.284);
  }
}
export function nearCourts(p: Pick<Pose, "x" | "z">) {
  return p.x < -459 && Math.hypot(p.x + 981, p.z + 152) < 502;
}
// Keep service lanes clear even when a pedestrian path and a forecourt
// have the same paving. Same quadratic fillet as sculta/foothills.py.
export function pedestrianLanes() {
  const lines: { x: number; z: number; dx: number; dz: number; dd: number; space: number }[] = [];
  for (const { anchors: ps, width } of Object.values(site.streets)) {
    const points = [ps[0]!];
    for (let i = 1; i + 1 < ps.length; i++) {
      const a = ps[i - 1]!,
        b = ps[i]!,
        c = ps[i + 1]!;
      for (let j = 0; j <= 14; j++) {
        const t = j / 14;
        points.push(b.map((v, k) => v + 0.5 * ((a[k]! - v) * (1 - t) ** 2 + (c[k]! - v) * t * t)));
      }
    }
    points.push(ps.at(-1)!);
    for (let i = 1; i < points.length; i++) {
      const x = points[i - 1]![0]!,
        z = points[i - 1]![1]!,
        dx = points[i]![0]! - x,
        dz = points[i]![1]! - z,
        dd = dx * dx + dz * dz;
      if (dd > 1e-6) lines.push({ x, z, dx, dz, dd, space: (width / 2 + 0.41) ** 2 });
    }
  }
  return (x: number, z: number) =>
    lines.some((p) => {
      const u = x - p.x,
        v = z - p.z;
      if (Math.abs(u) > Math.abs(p.dx) + 4 || Math.abs(v) > Math.abs(p.dz) + 4) return false;
      const t = Math.min(1, Math.max(0, (u * p.dx + v * p.dz) / p.dd));
      return (u - t * p.dx) ** 2 + (v - t * p.dz) ** 2 < p.space;
    });
}
