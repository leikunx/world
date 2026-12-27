import { hallFront, hallApproach, hallKey } from "./chemistry-plan";
import { map } from "./geography";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "./porch-plan";

// Preserve the southwest porch for old saves without labelling it as the auditorium.
const sites = [
  ["b382394", "化学楼", 156165997, 8],
  ["chemistry-annex", "化学楼群侧门", 156412908, 0],
] as const;
const standOff = 5.5;

const porches = sites.flatMap(([key, name, id, edge]) => {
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

export const chemistryAnnex = porches.find((site) => site.key === "chemistry-annex")!;
export const chemistryFronts = [...porches.filter((site) => site.key === "b382394"), hallFront];

export function chemistryWalk(key: string) {
  const front = chemistryFronts.find((site) => site.key === key);
  if (!front) return;
  const { walk, look, pitch } = front;
  return { walk, look, pitch };
}

export function chemistryApproach(x: number, z: number) {
  if (hallApproach(x, z)) return hallKey;
  return chemistryFronts.find((front) => {
    if (front.key === hallKey) return false;
    const dx = x - front.x;
    const dz = z - front.z;
    const depth = dx * front.sin + dz * front.cos;
    const across = dx * front.cos - dz * front.sin;
    return depth >= 0.65 && depth <= standOff + 1.2 && Math.abs(across) <= 2.3;
  })?.key;
}
