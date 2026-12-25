import { xiliSteps, xiliFronts, type XiliFront } from "./xili-plan";
import { sportsLocal } from "./haiyun-sports-grade";
import { lawLip } from "./law-bank";
import type { Outline } from "./geography";
import { streetBank } from "./residence-lines";
import { gates } from "./gates";
import {
  perimeterLines,
  perimeterAccess,
  revisedSpan,
  shoreFronts,
  type ShoreFront,
} from "./perimeter-lines";

type Interval = [number, number];
// Distances from the gate centre to the outside faces of the built jambs,
// booths or wing walls, in the gate's local -u and +u directions. The map's
// nominal frontage includes aprons and cannot be used as a clear opening.
const edges: Record<string, [number, number]> = {
  danan: [27, 27],
  qunxian: [13.52, 13.52],
  south: [21.26, 21.26],
  daxue: [5.77, 3.77],
  baicheng: [16.23, 16.23],
  haibin: [12.62, 12.62],
  dongqu: [8.385, 6.62],
  apartments: [9.5, 9.5],
  "apartments-west": [8.9, 8.9],
  north: [12.21, 12.21],
  hill: [6.02, 6.02],
};
// Haiyun already supplies two long walls whose endpoints are in perimeterLines.
const openings = [
  ...gates
    .filter((g) => g.id !== "haiyun")
    .map((g) => {
      const [left, right] = edges[g.id]!;
      return { ...g, left, right };
    }),
  ...perimeterAccess.map((g) => ({ ...g, left: g.width / 2 - 0.17, right: g.width / 2 - 0.17 })),
];
// Only cut the actual frontage. A radius cut would also remove the return
// walls near the apartment gates, opening unintended gaps around the bends.
function spans(x: number, z: number, dx: number, dz: number, L: number) {
  let segments: Interval[] = [[0, L]];
  for (const g of openings) {
    const u = (g.x - x) * dx + (g.z - z) * dz,
      v = (g.z - z) * dx - (g.x - x) * dz;
    const alignment = dx * Math.cos(g.yaw) - dz * Math.sin(g.yaw);
    if (Math.abs(v) > 0.02 || Math.abs(alignment) < 0.999) continue;
    const start = u - (alignment > 0 ? g.left : g.right) + 0.045,
      end = u + (alignment > 0 ? g.right : g.left) - 0.045;
    if (end < 0 || start > L) continue;
    const next: Interval[] = [];
    for (const [a, b] of segments) {
      if (start > a + 0.09) next.push([a, Math.min(b, start)]);
      if (end < b - 0.09) next.push([Math.max(a, end), b]);
    }
    segments = next;
  }
  return segments;
}
export interface WallRun {
  name: string;
  x: number;
  z: number;
  length: number;
  revised: boolean;
  frontage?: ShoreFront | XiliFront;
  yaw: number;
}
// Both the wall builder and the offline GIS use these finishes. They refer
// to the simulation, including areas where trees conceal the actual base.
export function perimeterFinish({
  name,
  x,
  z,
  frontage,
}: Pick<WallRun, "name" | "x" | "z" | "frontage">) {
  if (frontage) return frontage.finish;
  // March 2021 views from Yanwu and Daxue roads. Follow the observed
  // frontages, using the bends as approximate material transitions.
  if (name === "思明西南段") {
    if (x < -1106 && z > -267) return "stadium";
    if (x > -985 && x < -926 && z > 65) return "diamond";
    if (x >= -926 && x < -598 && z > 100) return "avenue";
    if (x >= -598 && x < -560 && z > 100) return "terrace";
    if (x >= -560 && x < -492 && z > 100) return "cut";
    if (x >= -492 && x < -411 && z > 100) return "pale";
  }
  // Coastal bend east of the Haibin gate. The stonework below the
  // Law podium is newer than the trees shown along the 2021 street.
  if (name === "海滨与东区南段" && x > 111.11 && x < 531.6 && z > 320) {
    if (x < lawLip[0]![0]) return "grove";
    if (x < lawLip.at(-1)![0]) return "podium";
    if (x < 393.27) return "cutbank";
    return "arts";
  }
  // The upper east drive runs against a vine-covered retaining wall.
  // The gate itself still has stone wing walls and vertical railings.
  if (name === "海滨与东区南段" && x > 546 && x < 549 && z > 300 && z < 460) return "ivy";
  // Haiyun phase II. The north-west planting stops approximately
  // at the gap between the sports centre and the film school.
  if (name === "海韵教学园北段") {
    if (z < 188) return x < 801 ? "hedge" : "granite";
    if (z < 352) return "wrought";
  }
  if (name === "海滨北段" && z > 195 && x > 400 && x < 605) return "woodland";
  if (name === streetBank) return "bank";
  if (name === "学生公寓东段" || name === "海韵二期南缘") return "street";
  if (
    name === "海韵二期沿街" ||
    name === "学生公寓南院" ||
    name === "学生公寓分馆路口" ||
    (name === "海韵北区住宅" && z > -0.78 * (x - 902) - 259)
  )
    return "dark";
  // Viewed from the lane northeast of the track. The exact point where
  // the iron posts change to a planted wire fence is still an estimate.
  if (name === "学生公寓与运动场") {
    const [u, v] = sportsLocal(x, z);
    if (Math.abs(u - 81) < 1) return v > 175 ? "track" : "climber";
  }
  if (/海韵教学|学生公寓与运动场/.test(name)) return "red";
  if (name === "海滨与东区南段" && x > 529 && x < 557 && z > 380) return "coast";
  return "light";
}
export function clippedRuns(retainingEdge?: Outline) {
  const result: WallRun[] = [];
  for (const line of perimeterLines) {
    const { name } = line;
    const seam =
      retainingEdge && name === "思明西南段"
        ? line.points.findIndex(([x, z]) => x === -192 && z === 185)
        : -1;
    const points = seam < 0 ? line.points : [...line.points.slice(0, seam + 1), ...retainingEdge!];
    for (let k = 1; k < points.length; k++) {
      const [x, z] = points[k - 1]!,
        [u, v] = points[k]!,
        L = Math.hypot(u - x, v - z);
      if (L < 0.09) continue;
      const dx = (u - x) / L,
        dz = (v - z) / L;
      const frontage = shoreFronts.get(points[k]!) ?? xiliFronts.get(points[k]!);
      for (const [start, b] of spans(x, z, dx, dz, L)) {
        // This cheek only borders the rising flight. Above the last
        // tread the landing opens sideways onto the corner porch.
        const a = frontage?.finish === "lip" ? L - xiliSteps.count * xiliSteps.run : start;
        result.push({
          name,
          x: x + (dx * (a + b)) / 2,
          z: z + (dz * (a + b)) / 2,
          length: b - a,
          frontage,
          revised: !!frontage || revisedSpan(points[k - 1]!, points[k]!),
          yaw: Math.atan2(-dz, dx),
        });
      }
    }
  }
  return result;
}
