import { map } from "./geography";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "./porch-plan";
import { porchPlate } from "./porch-sign";
import { residenceArrival } from "./residence-arrivals";
import type { ResidenceFront } from "./residence-front";

// The campus map supplies the building numbers. The porch and sign
// placement come from the existing game façades.
const addresses = [
  ["b393383", "凌云4", 560035885, 2],
  ["b393381", "凌云5", 560035884, 2],
  ["b394429", "凌云8", 560035886, 3],
  ["b394432", "凌云9", 560035887, 3],
  ["b394444", "凌云10", 560035888, 0],
] as const;

export const lingyunFascia = { depth: 2.113, height: 3.388 };

export const lingyunDoorways = addresses.flatMap(([key, name, id, edge]) => {
  const lot = map.buildings.find(([building]) => building === id);
  const arrival = residenceArrival(key);
  if (!lot || !arrival) return [];
  const face = frontagePlan(lot[2], bayWidth(id), id)[edge];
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
    // Leave camera room on the door side of the green rail at 凌云4.
    walk: key === "b393383" ? [x + 5.2 * s, z + 5.2 * c] : [arrival.walk[0]!, arrival.walk[1]!],
    look: [x + porchPlate.depth * s, z + porchPlate.depth * c],
    pitch: 0.025,
  };
  return [{ front, s, c, base: porchLevel({ ...face, door }) }];
});

export const lingyunFronts: Readonly<Partial<Record<string, ResidenceFront>>> = Object.fromEntries(
  lingyunDoorways.map(({ front }) => [front.key, front]),
);

export function lingyunFrontAt(x: number, z: number) {
  if (x < -415 || x > -319 || z < -592 || z > -538) return;
  return lingyunDoorways.find(({ front, s, c }) => {
    const dx = x - front.x;
    const dz = z - front.z;
    const ahead = dx * s + dz * c;
    return ahead >= 0.26 && ahead <= 7.65 && Math.abs(dx * c - dz * s) <= 2.3;
  })?.front;
}
