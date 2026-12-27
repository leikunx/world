import { map } from "./geography";
import { hillsideLots } from "./hillside-lots";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "./porch-plan";
import { porchPlate } from "./porch-sign";
import { terrainHeight } from "./relief";
import type { ResidenceFront } from "./residence-front";

// Pair the campus map addresses with the existing model porches.
const addresses = [
  ["b391213", "敬贤1", 560033635, 1],
  ["b391215", "敬贤2", 560033636, 1],
  ["b391218", "敬贤3", 560033637, 1],
  ["b391405", "敬贤4", 560033641, 0],
  ["b391409", "敬贤7", 560033638, 1],
  ["b391411", "敬贤8", 560033639, 1],
  ["b391413", "敬贤9", 560033640, 1],
  ["b391417", "敬贤10", 560033642, 1],
  ["b391420", "敬贤11", 560033643, 1],
  ["b391424", "敬贤12", 560033644, 1],
  ["b391426", "敬贤13", 560033646, 0],
  ["b391428", "敬贤14", 560033645, 0],
] as const;

function doorway(
  key: string,
  name: string,
  x: number,
  z: number,
  yaw: number,
  base: number,
  depth = porchPlate.depth,
  height = porchPlate.height,
) {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const front: ResidenceFront = {
    key,
    name,
    x,
    z,
    yaw,
    walk: [x + 4 * s, z + 4 * c],
    look: [x + depth * s, z + depth * c],
    pitch: -0.16,
  };
  return { front, s, c, base, depth, height };
}

function hillsideDoorway() {
  const key = "b391407";
  const [cx, cz, axis, , depth] = hillsideLots[key]!;
  const yaw = axis + Math.PI;
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const x = cx + (s * depth) / 2;
  const z = cz + (c * depth) / 2;
  const step = (u: number) => terrainHeight(x + c * u + s * 1.8, z - s * u + c * 1.8);
  const base = Math.max(terrainHeight(x, z) + 0.04, step(-1.27) - 0.144, step(1.27) - 0.144);
  // The small hillside house has a shallow fascia in front of its door.
  return doorway(key, "敬贤5", x, z, yaw, base, 1.318, 3.05);
}

export const jingxianDoorways = addresses
  .flatMap(([key, name, id, edge]) => {
    const lot = map.buildings.find(([building]) => building === id);
    if (!lot) return [];
    const face = frontagePlan(lot[2], bayWidth(id), id)[edge];
    if (!face) return [];
    const door = publicPorch(id, face);
    if (door === undefined) return [];
    const yaw = face.yaw;
    const x = face.x + Math.cos(yaw) * door;
    const z = face.z - Math.sin(yaw) * door;
    return [doorway(key, name, x, z, yaw, porchLevel({ ...face, door }))];
  })
  .concat(hillsideDoorway());

export const jingxianFronts: Readonly<Partial<Record<string, ResidenceFront>>> = Object.fromEntries(
  jingxianDoorways.map(({ front }) => [front.key, front]),
);

export function jingxianFrontAt(x: number, z: number) {
  if (x < -537 || x > -454 || z < -626 || z > -438) return;
  let match: ResidenceFront | undefined;
  let nearest = Infinity;
  for (const { front, s, c } of jingxianDoorways) {
    const dx = x - front.x;
    const dz = z - front.z;
    const ahead = dx * s + dz * c;
    if (!(ahead >= 0.26 && ahead <= 5.45 && Math.abs(dx * c - dz * s) <= 2.08)) continue;
    const gap = dx * dx + dz * dz;
    if (gap >= nearest) continue;
    nearest = gap;
    match = front;
  }
  return match;
}
