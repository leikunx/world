import lots from "../../../../../data/survey/haiyun-neighbors/footprints.json" with { type: "json" };

const lot = lots.buildings.find(({ id }) => id === "N06")!;
const sin = Math.sin(lot.yaw);
const cos = Math.cos(lot.yaw);

// The lot positions are from the existing model schedule. The exterior
// stair and threshold elevations are game estimates from the terrain grid.
export const sportsSouthEntrance = {
  yaw: lot.yaw,
  lanes: [-5.76, 0, 5.76],
  door: 1.416,
  perch: 2.05,
  sill: 26.83,
  width: 16.6,
  crest: 3.25,
  courses: 12,
  run: 0.47,
  rise: 0.16,
  apron: 16.8,
} as const;

export function sportsSouthPoint(u: number, v: number) {
  const front = lot.depth / 2 + v;
  return { x: lot.x + u * cos + front * sin, z: lot.z - u * sin + front * cos };
}
