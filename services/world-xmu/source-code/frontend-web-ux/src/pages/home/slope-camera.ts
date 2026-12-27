import { cameraReach } from "./chase-motion";

export function nearRetainingWall(x: number, z: number) {
  return (
    // The Lingfeng 09 route turns beside the eastern retaining wall.
    (x > -454 && x < -425 && z > -653 && z < -622) ||
    // The lane below Lingfeng 04 runs along a close side wall.
    (x > -515 && x < -490 && z > -748 && z < -724) ||
    // Include the police frontage east of the stone apron.
    (x > -565 && x < -536 && z > -704 && z < -688)
  );
}

const turns = [0.14, 0.28, 0.42, 0.56, 0.75, 0.94, 1.15, 1.35];

// Graded Siming GLB bounds. The long police apron can hide the boots
// even on the walkable side of its collision edge.
const retainingWalls = (
  [
    [-502.55, 42.795, -737.65, 8.844, 3.665, 0.42, -1.51338973],
    [-500.987, 42.968, -742.833, 3.44, 1.574, 0.954, -3.080131],
    [-560.258, 26.157, -700.429, 24.25, 1.895, 1.68, -0.43413521],
  ] as const
).map(([x, y, z, width, height, depth, yaw]) => ({
  x,
  z,
  bottom: y - height / 2,
  top: y + height / 2,
  halfWidth: width / 2 + 0.04,
  halfDepth: depth / 2 + 0.04,
  c: Math.cos(yaw),
  s: Math.sin(yaw),
}));

export function slopeSightReach(
  x: number,
  z: number,
  dx: number,
  dz: number,
  feet: number,
  eye: number,
  reach: number,
) {
  if (!reach) return 0;
  let safe = reach;
  const ankle = feet + 0.16;
  const head = feet + 1.73;
  for (const wall of retainingWalls) {
    const ox = x - wall.x;
    const oz = z - wall.z;
    if (Math.max(Math.abs(ox), Math.abs(oz)) > safe + wall.halfWidth + wall.halfDepth) continue;
    const [here, across] = [ox * wall.c - oz * wall.s, ox * wall.s + oz * wall.c];
    const [along, away] = [dx * wall.c - dz * wall.s, dx * wall.s + dz * wall.c];
    const [start, end] = interval(here, along, wall.halfWidth);
    const [near, far] = interval(across, away, wall.halfDepth);
    const enter = Math.max(start, near, 0);
    const exit = Math.min(end, far, safe);
    if (enter > exit) continue;
    const low = ankle + ((eye - ankle) * (eye >= ankle ? enter : exit)) / reach;
    const high = head + ((eye - head) * (eye >= head ? exit : enter)) / reach;
    if (low <= wall.top && high >= wall.bottom) safe = Math.max(0, enter - 0.1);
  }
  return safe;
}

function interval(origin: number, direction: number, half: number): readonly [number, number] {
  if (!direction) return Math.abs(origin) > half ? [Infinity, -Infinity] : [-Infinity, Infinity];
  const a = (-half - origin) / direction;
  const b = (half - origin) / direction;
  return [Math.min(a, b), Math.max(a, b)];
}

export function slopeBoom(
  ideal: number,
  previous: number,
  dt: number,
  blocked: (turn: number, distance: number) => boolean,
  visible: (turn: number, reach: number) => number,
) {
  const clear = (turn: number) =>
    visible(
      turn,
      cameraReach(ideal, "stairs", (back) => blocked(turn, back)),
    );
  const direct = clear(0);
  const fullFigure = Math.min(2.75, ideal);
  if (direct >= fullFigure) {
    const turn = previous * Math.exp(-8 * dt);
    if (Math.abs(turn) < 0.008) return { turn: 0, reach: direct };
    const reach = clear(turn);
    return reach >= fullFigure ? { turn, reach } : { turn: 0, reach: direct };
  }

  // Keep the previous shoulder while it has space for the player. A wall
  // can leave a clear lane along its edge at the original camera height.
  const side = Math.sign(previous) || 1;
  let best = { turn: 0, reach: direct };
  if (previous) {
    const reach = clear(previous);
    if (reach >= fullFigure) return { turn: previous, reach };
    if (reach > direct) best = { turn: previous, reach };
  }
  for (const offset of turns) {
    for (const turn of [side * offset, -side * offset]) {
      const reach = clear(turn);
      if (reach >= fullFigure) return { turn, reach };
      if (reach > best.reach + 0.08) best = { turn, reach };
    }
  }
  return best;
}
