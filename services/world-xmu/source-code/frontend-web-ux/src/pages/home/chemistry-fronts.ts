import { map } from "./geography";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "./porch-plan";

// These two campus-map buildings have separate short porches in the game model.
const sites = [
  ["b382394", "化学楼", 156165997, 8],
  ["b387933", "化学报告厅", 156412908, 0],
] as const;
const standOff = 5.5;

export const chemistryFronts = sites.flatMap(([key, name, id, edge]) => {
  const outline = map.buildings.find(([building]) => building === id)?.[2];
  const face = outline && frontagePlan(outline, bayWidth(id), id)[edge];
  if (!face) return [];
  const door = publicPorch(id, face);
  if (door === undefined) return [];
  const { yaw } = face;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const x = face.x + door * cos;
  const z = face.z - door * sin;
  return [
    {
      key,
      name,
      x,
      z,
      yaw,
      sin,
      cos,
      base: porchLevel({ ...face, door }),
      walk: [x + standOff * sin, z + standOff * cos],
      look: [x + 0.63 * sin, z + 0.63 * cos],
      pitch: -0.02,
    },
  ];
});

export function chemistryWalk(key: string) {
  const front = chemistryFronts.find((site) => site.key === key);
  if (!front) return;
  const { walk, look, pitch } = front;
  return { walk, look, pitch };
}

export function chemistryApproach(x: number, z: number) {
  return chemistryFronts.find((front) => {
    const dx = x - front.x;
    const dz = z - front.z;
    const depth = dx * front.sin + dz * front.cos;
    const across = dx * front.cos - dz * front.sin;
    return depth >= 0.65 && depth <= standOff + 1.2 && Math.abs(across) <= 2.3;
  })?.key;
}
