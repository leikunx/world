import { porchPlate } from "./porch-sign";
import { map } from "./geography";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "./porch-plan";
import type { ResidenceFront } from "./residence-front";

// Campus map numbers paired with the public-facing porch in the game model.
const addresses = [
  ["b391091", "大南14", 560033650, 1],
  ["b391093", "大南15", 560033651, 1],
  ["b391095", "大南16", 560033652, 0],
  ["b391075", "笃行1", 560033653, 1],
  ["b391077", "笃行2", 560033654, 0],
  ["b391080", "笃行3", 560033655, 0],
] as const;

export const laneDoorways = addresses.flatMap(([key, name, id, edge]) => {
  const lot = map.buildings.find(([building]) => building === id);
  if (!lot) return [];
  const outline = lot[2];
  const face = frontagePlan(outline, bayWidth(id), id)[edge];
  if (!face) return [];
  const door = publicPorch(id, face);
  if (door === undefined) return [];
  const { yaw } = face;
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const x = face.x + c * door;
  const z = face.z - s * door;
  const front: ResidenceFront = {
    key,
    name,
    x,
    z,
    yaw,
    walk: [x + 4 * s, z + 4 * c],
    look: [x + porchPlate.depth * s, z + porchPlate.depth * c],
    pitch: -0.16,
  };
  return [{ front, s, c, base: porchLevel({ ...face, door }) }];
});

export const laneFronts: Readonly<Partial<Record<string, ResidenceFront>>> = Object.fromEntries(
  laneDoorways.map(({ front }) => [front.key, front]),
);

export function laneFrontAt(x: number, z: number) {
  if (x < -594 || x > -530 || z < -622 || z > -536) return;
  return laneDoorways.find(({ front, s, c }) => {
    const dx = x - front.x;
    const dz = z - front.z;
    const ahead = dx * s + dz * c;
    return ahead >= 0.8 && ahead <= 5.45 && Math.abs(dx * c - dz * s) <= 2.08;
  })?.front;
}
