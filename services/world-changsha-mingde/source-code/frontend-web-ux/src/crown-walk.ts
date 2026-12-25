import { beforeStand, earlyBend } from "./edition";
import { photoTrees } from "./plantings";
import { crownLean, rows } from "./sports-canopy";
import type { Place } from "./site";

// The viewpoints stand on the walkable side of the wall, on the verge
// or inside the school. Don't spawn on a trunk, a roadway or the track.
const standing = {
  SW: [
    [-160.92, 14.43],
    [-158.41, 19.67],
    [-154.7, 23.81],
    [-149.9, 27.61],
  ],
  E: [
    [-51.75, -112.72],
    [-52.35, -93.12],
    [-52.65, -83.86],
    [-52.51, -88.05],
    [-52.73, -80.1],
    [-53.36, -59.54],
    [-53.26, -64.18],
    [-53.55, -55.5],
    [-53.74, -47.55],
    [-54.01, -39.95],
    [-54.23, -32.98],
    [-54.51, -25.32],
    [-55.07, -7.73],
  ],
  W: [
    [-169.39, -137.05],
    [-169.41, -136.89],
    [-170.51, -117.44],
    [-170.38, -120.11],
    [-170.87, -111.11],
    [-171.49, -100.41],
    [-171.91, -92.03],
    [-172.49, -81.54],
    [-173.07, -71.99],
    [-173.55, -63.16],
    [-174.08, -54.23],
    [-174.43, -46.13],
    [-175.2, -26.71],
    [-175.11, -29.04],
    [-173.51, -23.32],
    [-175.74, -13.63],
    [-175.97, -7.09],
    [-176.83, 13.12],
  ],
  S: [
    [-159.57, 37.15],
    [-151.35, 40.57],
    [-144.93, 43.33],
    [-138.91, 45.83],
    [-131.16, 49.15],
    [-126.42, 51.13],
    [-117.03, 55.1],
    [-114.85, 56.04],
    [-105.45, 59.95],
  ],
  G: [
    [-48.53, 3.64],
    [-70.54, 19.24],
    [-151.93, -152.24],
  ],
  NW: [
    [-137.43, -154.88],
    [-112.23, -153.91],
    [-120.2, -152.35],
    [-99.72, -154.83],
    [-94.33, -154.16],
    [-94.01, -153.18],
    [-98.71, -155.11],
  ],
  WX: [
    [-198.38, -74.62],
    [-198.78, -65.83],
    [-200.18, -54.03],
    [-199.86, -45.75],
    [-196.28, -34.89],
    [-201.96, -28.49],
    [-201.15, -21.37],
  ],
  SX: [
    [-156.06, 61.94],
    [-135.36, 64.27],
    [-128.73, 67.94],
    [-130.93, 71.07],
  ],
  bend: [
    [-154.65, 26.78],
    [-146.13, 25.68],
    beforeStand ? [-138.8, 25.07] : [-138.8, 26.83],
    beforeStand ? [-132.56, 25.64] : [-133.43, 29.17],
    [-125.96, 30.34],
    [-121.1, 31.08],
    [-114.95, 32.68],
    [-106.67, 31.51],
    [-100.27, 29.22],
    [-94.62, 28.03],
  ],
  verge: [
    beforeStand ? [-125.78, 31.12] : [-133.06, 28.82],
    [-125.85, 31.43],
    [-119.29, 33.21],
    [-113.2, 36.43],
    [-109.29, 42.64],
    [-103.68, 46.66],
    [-95.95, 46.78],
  ],
} as const;
const labels: Record<keyof typeof standing, string> = {
  SW: "南弯树池",
  E: "篮球场边",
  W: "新联路校侧",
  S: "豹子岭路校侧",
  G: "体育馆和北端",
  NW: "北弯树列",
  WX: "新联路对街",
  SX: "豹子岭路对街",
  bend: "南弯道内排",
  verge: "南弯道斜排",
};
export const crownStops = photoTrees.flatMap((t) => {
  if (!t.plot || !t.number) return [];
  if (earlyBend ? t.plot !== "bend" && t.plot !== "verge" : !Object.hasOwn(rows, t.plot)) return [];
  const group = t.plot as keyof typeof standing;
  const [x, z] = standing[group][t.number - 1]!;
  const [dx, dz] = crownLean(t.plot, t.number);
  const heading = (Math.atan2(t.x - x + dx * 0.53, z - t.z - dz * 0.53) * 180) / Math.PI;
  const pitch =
    (Math.atan2(t.y + t.h * (group === "E" ? 0.62 : 0.57) - 1.795, Math.hypot(t.x - x, t.z - z)) *
      180) /
    Math.PI;
  const id = "tree-" + group + t.number;
  const label = group === "G" ? (t.number === 3 ? "看台北端" : "体育馆北侧") : labels[group];
  const name = label + " · 第 " + t.number + " 棵";
  return [{ id, t, x, z, heading, pitch, name }];
});
export function atCrown(spot: string, place: Place) {
  const found = crownStops.find((item) => item.id === spot);
  if (!found) return place;
  const { x, z, heading, pitch, name, t } = found;
  return {
    ...place,
    x,
    z,
    heading,
    pitch,
    name,
    pin: [t.x, t.y + t.h * 0.655, t.z],
    note: "按影像推定的树位。树高、品种和栽植年份未经现场核实。",
  } satisfies Place;
}
