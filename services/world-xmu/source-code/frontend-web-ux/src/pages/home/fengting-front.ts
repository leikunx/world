import { map, type Pair } from "./geography";
import { hillsideLots } from "./hillside-lots";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "./porch-plan";
import type { ResidenceFront } from "./residence-front";
import { residenceArrival } from "./residence-arrivals";
import { terrainHeight } from "./relief";

export const fengtingReferenceKey = "b390919";

const porches = [
  ["b390924", "丰庭1", 560033658, 1],
  ["b390911", "丰庭2", 560033660, 2],
  ["b390917", "丰庭4", 560033659, 3],
  ["b390926", "丰庭5", 560033657, 3],
] as const;

type SignSite = {
  front: ResidenceFront;
  base: number;
  height: number;
  depth: number;
  width: number;
  panelHeight: number;
  reach: number;
  halfWidth: number;
};

function frame(x: number, z: number, yaw: number) {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return (u: number, v: number): Pair => [x + u * c + v * s, z - u * s + v * c];
}

const sites: SignSite[] = porches.flatMap(([key, name, id, edge]) => {
  const lot = map.buildings.find(([building]) => building === id);
  const arrival = residenceArrival(key);
  if (!lot || !arrival) return [];
  const face = frontagePlan(lot[2], bayWidth(id), id)[edge];
  if (!face) return [];
  const door = publicPorch(id, face);
  if (door === undefined) return [];
  const { yaw } = face;
  const [x, z] = frame(face.x, face.z, yaw)(door, 0);
  const at = frame(x, z, yaw);
  // Mount on the front fascia of the canopy so an arriving walker stays
  // below the lettering even when the doorway is centered behind them.
  const depth = 2.113;
  // View the porch diagonally from the path so the rail leaves camera room.
  const walk: Pair = key === "b390926" ? at(1.75, 2.6) : [arrival.walk[0]!, arrival.walk[1]!];
  // A level approach leaves the porch fascia above the avatar in frame.
  const look = at(0, 0.687);
  const pitch = key === "b390926" ? arrival.pitch : 0.025;
  return [
    {
      front: { key, name, x, z, yaw, walk, look, pitch },
      base: porchLevel({ ...face, door }),
      height: 3.388,
      depth,
      width: 1.6,
      panelHeight: 0.248,
      reach: key === "b390926" ? 4.2 : 7.65,
      halfWidth: 2.2,
    },
  ];
});

// The documented Danan Road arcade is a runtime house. Its front is -Z
// in the block frame and the number sits on the first balcony's brick fascia.
{
  const key = "b390908";
  const [cx, cz, backYaw, , depth] = hillsideLots[key]!;
  const yaw = backYaw - Math.PI;
  const [x, z] = frame(cx, cz, yaw)(0, depth / 2);
  const at = frame(x, z, yaw);
  const arrival = residenceArrival(key)!;
  sites.push({
    front: {
      key,
      name: "丰庭3",
      x,
      z,
      yaw,
      walk: [arrival.walk[0]!, arrival.walk[1]!],
      look: at(0, 0.036),
      pitch: arrival.pitch,
    },
    base: Math.max(
      terrainHeight(x, z) + 0.04,
      terrainHeight(...at(-1.27, 1.8)) - 0.144,
      terrainHeight(...at(1.27, 1.8)) - 0.144,
    ),
    height: 3.514,
    depth: 0.036,
    width: 1.6,
    panelHeight: 0.248,
    reach: 9.6,
    halfWidth: 5.2,
  });
}

// The 1/6 roof record shares a shell. This is a wayfinding reference on
// the east wing's existing stone band, measured from the graded GLB.
{
  const key = fengtingReferenceKey;
  const x = -553.15;
  const z = -508.7;
  const yaw = -0.4393161285342876;
  const arrival = residenceArrival(key)!;
  sites.push({
    front: {
      key,
      name: "丰庭6",
      x,
      z,
      yaw,
      walk: [arrival.walk[0]!, arrival.walk[1]!],
      look: frame(x, z, yaw)(0, 0.234),
      pitch: arrival.pitch,
    },
    base: 22.18,
    height: 0,
    depth: 0.234,
    width: 2.42,
    panelHeight: 0.34,
    reach: 6.55,
    halfWidth: 5.5,
  });
}

export const fengtingSignSites: readonly SignSite[] = sites;

export const fengtingFronts: Readonly<Partial<Record<string, ResidenceFront>>> = Object.fromEntries(
  sites.map(({ front }) => [front.key, front]),
);

export function fengtingFrontAt(x: number, z: number): ResidenceFront | undefined {
  if (x < -620 || x > -545 || z < -553 || z > -445) return;
  let match: ResidenceFront | undefined;
  let nearest = Infinity;
  for (const { front, reach, halfWidth } of sites) {
    const dx = x - front.x;
    const dz = z - front.z;
    const s = Math.sin(front.yaw);
    const c = Math.cos(front.yaw);
    const ahead = dx * s + dz * c;
    if (ahead < 0.3 || ahead > reach || Math.abs(dx * c - dz * s) > halfWidth) continue;
    const distance = dx * dx + dz * dz;
    if (distance >= nearest) continue;
    nearest = distance;
    match = front;
  }
  return match;
}
