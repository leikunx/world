type Pair = [number, number];

// Game façades from the current frontage model. The direction is the
// outward normal of the door, which can differ from the roof pin.
const addresses = {
  b386918: ["国光1", -641.9, -616.15, 2.711525698, 6.2, 7.7],
  b386920: ["国光2", -618.95, -669.7, 2.7297032, 6.2, 7.7],
  b386922: ["国光3", -609.045, -692.1325, -0.409077385, 6.2, 7.7],
  b390588: ["大南2", -682.95, -556.95, 1.177738308, 4, 5.5],
  b390589: ["大南3", -682.95, -578.75, 2.758065138, 6.2, 7.7],
  b390590: ["大南4", -665.783205, -557.14255, Math.PI - 0.407, 5.8, 7.3],
  b390595: ["大南5", -656.7, -571.55, 1.236700721, 3.65, 4.95],
  b390597: ["大南7", -648.35, -565.15, -2.003885766, 3.65, 4.95],
} as const;

export interface ResidenceFront {
  key: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  walk: Pair;
  look: Pair;
  pitch: number;
}

const fronts = Object.entries(addresses).map(([key, [name, x, z, yaw, stop, reach]]) => {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const at = (v: number): Pair => [x + v * s, z + v * c];
  const front: ResidenceFront = {
    key,
    name,
    x,
    z,
    yaw,
    walk: at(stop),
    look: at(key === "b390590" ? 0.178 : 0.719),
    pitch: -0.16,
  };
  return { front, reach, s, c };
});

export const residenceFronts: Readonly<Partial<Record<string, ResidenceFront>>> =
  Object.fromEntries(fronts.map(({ front }) => [front.key, front]));

// Resolve the small approach in front of each numbered door. Shared lanes
// and the separate iron courtyard gates keep their area-level identities.
export function residenceFrontAt(x: number, z: number): ResidenceFront | undefined {
  if (x < -695 || x > -600 || z < -705 || z > -548) return;
  let match: ResidenceFront | undefined;
  let nearest = Infinity;
  for (const { front, reach, s, c } of fronts) {
    const dx = x - front.x;
    const dz = z - front.z;
    const ahead = dx * s + dz * c;
    if (ahead < 0.26 || ahead > reach || Math.abs(dx * c - dz * s) > 2.3) continue;
    const distance = dx * dx + dz * dz;
    if (distance >= nearest) continue;
    nearest = distance;
    match = front;
  }
  return match;
}
