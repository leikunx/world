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

export function nearNarrowWalk(x: number, z: number) {
  return (
    // Duxing courtyard, including the walk around the shade tree.
    (x > -554 && x < -536 && z > -548 && z < -532) ||
    // Fengting west gate, approach street and 5's raised steps.
    (x > -629 && x < -585 && z > -557 && z < -518) ||
    // The retaining edge and building returns between Fengting 2 and 3.
    (x > -601 && x < -575 && z > -497 && z < -449) ||
    // The path below Jingxian 3.
    (x > -541 && x < -510 && z > -502 && z < -481)
  );
}

export const shoulderTurns = [0.14, 0.28, 0.42, 0.56, 0.75, 0.94, 1.15, 1.35];

// Graded Siming GLB bounds. The long police apron can hide the boots
// even on the walkable side of its collision edge.
const retainingWalls = sightBounds([
  [-502.55, 42.795, -737.65, 8.844, 3.665, 0.42, -1.51338973],
  [-500.987, 42.968, -742.833, 3.44, 1.574, 0.954, -3.080131],
  [-560.258, 26.157, -700.429, 24.25, 1.895, 1.68, -0.43413521],
]);

// Jingxian 3 apron and trim, then Duxing's rainwater pipe and corner support.
const narrowObstacles = sightBounds([
  [-516.216, 18.954, -477.533, 40.8824, 1.395, 1.68, -0.44505],
  [-530.568, 25.531, -494.987, 0.129, 10.86, 0.461, -2.01271],
  [-546.701, 26.514, -546.841, 0.136, 12.8, 0.136, -0.425],
  [-541.978, 22.147, -544.329, 0.372, 3.65, 0.468, -0.425],
  [-541.975, 20.876, -544.336, 0.509, 1.073, 0.561, -0.425],
  [-545.536, 26.83, -546.683, 0.129, 10.86, 0.461, -0.425],
  [-540.05, 21.12, -544.2, 15.1676, 1.965, 0.42, -0.425],
]);

export function sightBounds(
  meshes: readonly (readonly [
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    yaw: number,
  ])[],
) {
  return meshes.map(([x, y, z, width, height, depth, yaw]) => ({
    x,
    z,
    bottom: y - height / 2,
    top: y + height / 2,
    halfWidth: width / 2 + 0.04,
    halfDepth: depth / 2 + 0.04,
    c: Math.cos(yaw),
    s: Math.sin(yaw),
  }));
}

export function slopeSightReach(
  x: number,
  z: number,
  dx: number,
  dz: number,
  feet: number,
  eye: number,
  reach: number,
  narrow = false,
  torsoOnly = false,
) {
  return boundsSightReach(
    narrow ? narrowObstacles : retainingWalls,
    x,
    z,
    dx,
    dz,
    feet,
    eye,
    reach,
    torsoOnly,
  );
}

export function boundsSightReach(
  bounds: ReturnType<typeof sightBounds>,
  x: number,
  z: number,
  dx: number,
  dz: number,
  feet: number,
  eye: number,
  reach: number,
  torsoOnly = false,
) {
  if (!reach) return 0;
  let safe = reach;
  const ankle = feet + (torsoOnly ? 1.27 : 0.16);
  const head = feet + 1.73;
  for (const wall of bounds) {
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
  return shoulderBoom(ideal, previous, Math.exp(-8 * dt), (turn) =>
    visible(
      turn,
      cameraReach(ideal, "stairs", (back) => blocked(turn, back)),
    ),
  );
}

type Boom = { turn: number; reach: number };

function shoulderBoom(
  ideal: number,
  previous: number,
  relax: number,
  clear: (turn: number) => number,
  offsets = shoulderTurns,
): Boom {
  const direct = clear(0);
  const fullFigure = Math.min(2.75, ideal);
  if (direct >= fullFigure) {
    const turn = previous * relax;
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
  for (const offset of offsets) {
    for (const turn of [side * offset, -side * offset]) {
      const reach = clear(turn);
      if (reach >= fullFigure) return { turn, reach };
      if (reach > best.reach + 0.08) best = { turn, reach };
    }
  }
  return best;
}

export function narrowBoom(
  ideal: number,
  previous: Boom | undefined,
  dt: number,
  blocked: (turn: number, distance: number) => boolean,
  visible: (turn: number, reach: number, torsoOnly?: boolean) => number,
  blockedNear?: (turn: number, distance: number) => boolean,
  offsets = shoulderTurns,
): Boom {
  const limit = offsets[offsets.length - 1]!;
  const shoulder = Math.max(-limit, Math.min(limit, previous?.turn ?? 0));
  const physical = (angle: number, max: number) => {
    if (blockedNear) {
      const end = Math.min(max, 0.32);
      let clear = 0;
      // Sweep from the body with a narrow probe. A legal stance beside a
      // pier can put the pivot inside the wider lens clearance margin.
      for (let i = 1; i <= 5; i++) {
        const back = (end * i) / 5;
        if (blockedNear(angle, back)) return clear;
        if (!blocked(angle, back)) clear = back;
      }
      if (clear < 0.32) return clear;
    }
    return cameraReach(max, "stairs", (back) => blocked(angle, back));
  };
  const sight = (angle: number, reach: number, torsoOnly = false) => {
    const distance = visible(angle, reach, torsoOnly);
    // Sightline clipping can shorten the boom back into the lens margin.
    return blockedNear && distance < reach && blocked(angle, distance) ? 0 : distance;
  };
  const full = shoulderBoom(
    ideal,
    shoulder,
    0,
    (angle) => sight(angle, physical(angle, ideal)),
    offsets,
  );
  // A low slab can overlap the character's boots. Keep a view of the torso
  // and head if framing the whole figure would force the camera to eye level.
  const clear = (angle: number, max: number) => {
    const reach = physical(angle, max);
    const figure = sight(angle, reach);
    return figure < Math.min(0.81, reach) ? sight(angle, reach, true) : figure;
  };
  const desired =
    full.reach < Math.min(0.81, ideal)
      ? shoulderBoom(ideal, shoulder, 0, (angle) => clear(angle, ideal), offsets)
      : full;
  if (!previous) return desired;
  let change = angleBetween(desired.turn, previous.turn);
  // A tree close to the avatar can split the shoulder positions. If the
  // direct arc would squeeze out the avatar, circle the other way.
  if (Math.abs(change) > 0.3 && desired.reach > 0.91) {
    const alternate = change - Math.sign(change) * 2 * Math.PI;
    const fits = (arc: number) => {
      const segments = Math.ceil(Math.abs(arc) / 0.16);
      for (let i = 1; i < segments; i++) {
        if (clear(previous.turn + (arc * i) / segments, 0.91) < 0.89) return false;
      }
      return true;
    };
    if (!fits(change) && fits(alternate)) change = alternate;
  }
  const maxTurn = dt * 3.1;
  const turnStep = Math.max(-maxTurn, Math.min(maxTurn, change));
  let turn = previous.turn + turnStep;
  const step = dt * 13;
  const shoulderFloor = blockedNear ? Math.min(previous.reach, 0.48) : 0;
  const minimum = Math.min(ideal, Math.max(shoulderFloor, previous.reach - step));
  const maximum = Math.min(ideal, previous.reach + step);
  let reach = clear(turn, maximum);
  if (reach < minimum && turnStep) {
    // Retract on the current side of the obstacle, then carry on turning.
    // Recheck the old bearing too since the walker may have moved.
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 5; i++) {
      const at = (lo + hi) * 0.5;
      if (clear(previous.turn + turnStep * at, minimum) >= minimum) lo = at;
      else hi = at;
    }
    turn = previous.turn + turnStep * lo;
    reach = clear(turn, minimum);
  }
  return { turn: angleBetween(turn, 0), reach };
}

export function angleBetween(a: number, b: number) {
  const difference = a - b;
  return Math.atan2(Math.sin(difference), Math.cos(difference));
}
