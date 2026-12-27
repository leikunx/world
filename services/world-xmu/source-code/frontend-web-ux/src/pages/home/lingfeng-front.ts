import { porchPlate } from "./porch-sign";
import { map } from "./geography";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "./porch-plan";
import type { ResidenceFront } from "./residence-front";
import { residenceArrival } from "./residence-arrivals";

// Tie each university directory key to the existing outside door in the
// frontage model. Some buildings also have an unmarked door on the far side.
const addresses = [
  ["b511340", "凌峰01", 560035874],
  ["b511341", "凌峰02", 560035873],
  ["b511342", "凌峰03", 560035872],
  ["b511343", "凌峰04", 560035871],
  ["b511345", "凌峰06", 560035869],
  ["b511346", "凌峰07", 560035868],
  ["b511348", "凌峰08", 560035866],
  ["b511349", "凌峰09", 560035867, 2.85],
  ["b511350", "凌峰10", 560035865, 3.8],
] as const;

export const lingfengDoors = addresses.flatMap(([key, name, id, stop]) => {
  const lot = map.buildings.find(([building]) => building === id);
  const arrival = residenceArrival(key);
  if (!lot || !arrival) return [];
  const outline = lot[2];
  // Both the exported model and the runtime porch use this facade schedule.
  // The prior lookup point identifies which exterior door the directory used.
  for (const face of frontagePlan(outline, bayWidth(id), id)) {
    const door = publicPorch(id, face);
    if (door === undefined) continue;
    const { yaw } = face;
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const x = face.x + c * door;
    const z = face.z - s * door;
    if (Math.hypot(arrival.look[0]! - x, arrival.look[1]! - z) > 0.02) continue;
    const [walkX, walkZ] = arrival.walk;
    // The narrow 09/10 courts need a shorter stop on the door axis.
    // This lets a player continue facing forward and stop at the threshold.
    const walkV = stop ?? (walkX! - x) * s + (walkZ! - z) * c;
    const front: ResidenceFront = {
      key,
      name,
      x,
      z,
      yaw,
      walk: stop === undefined ? [walkX!, walkZ!] : [x + stop * s, z + stop * c],
      look: [x + porchPlate.depth * s, z + porchPlate.depth * c],
      pitch: arrival.pitch,
    };
    return [
      {
        front,
        walkV,
        s,
        c,
        base: porchLevel({ ...face, door }),
      },
    ];
  }
  return [];
});

export const lingfengFronts: Readonly<Partial<Record<string, ResidenceFront>>> = Object.fromEntries(
  lingfengDoors.map(({ front }) => [front.key, front]),
);

export function lingfengFrontAt(x: number, z: number): ResidenceFront | undefined {
  let match: ResidenceFront | undefined;
  let nearest = Infinity;
  for (const { front, walkV, s, c } of lingfengDoors) {
    const dx = x - front.x;
    const dz = z - front.z;
    const ahead = dx * s + dz * c;
    if (ahead < 0.27 || ahead > walkV + 1.35 || Math.abs(dx * c - dz * s) > 2.3) continue;
    const distance = dx * dx + dz * dz;
    if (distance >= nearest) continue;
    nearest = distance;
    match = front;
  }
  return match;
}
