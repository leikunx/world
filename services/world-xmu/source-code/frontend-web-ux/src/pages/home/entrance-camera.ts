// The three approaches use closely spaced model walls, door piers or gate leaves.
export function nearTightEntrance(x: number, z: number) {
  return (
    Math.hypot(x + 720, z + 680) < 12 ||
    Math.hypot(x + 640.23, z + 699.875) < 13 ||
    Math.hypot(x + 651, z + 569) < 14
  );
}

// The graded GLB pier projects past the doorway collider. Include shoulder
// width in the camera ray so the centre can be clear without hiding an arm.
export function microscopePier(x: number, y: number, z: number) {
  const dx = x + 720.524;
  const dz = z + 679.713;
  return (
    Math.abs(y - 16.864) < 1.98 &&
    Math.abs(dx * 0.417 - dz * 0.909) < 0.426 &&
    Math.abs(dx * 0.909 + dz * 0.417) < 0.474
  );
}

type Ray = (turn: number, back: number) => boolean;
const shoulderReach = 0.72;
const turns = [0.14, 0.28, 0.42, 0.58, 0.78, 1.04, 1.3];

function clearReach(blocked: Ray, turn: number, ideal: number) {
  const steps = Math.ceil(ideal / 0.12);
  let last = 0;
  for (let i = 1; i <= steps; i++) {
    const back = (ideal * i) / steps;
    if (blocked(turn, back)) {
      let hit = back;
      for (let j = 0; j < 5; j++) {
        const middle = (last + hit) / 2;
        if (blocked(turn, middle)) hit = middle;
        else last = middle;
      }
      return last;
    }
    last = back;
  }
  return ideal;
}

export function entranceBoom(ideal: number, previous: number, dt: number, blocked: Ray) {
  const direct = clearReach(blocked, 0, ideal);
  if (direct >= shoulderReach) {
    const turn = previous * Math.exp(-11 * dt);
    if (Math.abs(turn) < 0.008) return { turn: 0, reach: direct };
    const reach = clearReach(blocked, turn, ideal);
    return reach >= shoulderReach ? { turn, reach } : { turn: 0, reach: direct };
  }

  // A pier can leave room around the shoulder while blocking the centre of the boom.
  // Keep the first usable side and release it gradually once the centre clears.
  const side = Math.sign(previous) || 1;
  const close = Math.min(ideal, 1.35);
  if (Math.abs(previous) >= 0.008) {
    const reach = clearReach(blocked, previous, close);
    if (reach >= shoulderReach) return { turn: previous, reach };
  }
  for (const offset of turns) {
    for (const turn of [side * offset, -side * offset]) {
      const reach = clearReach(blocked, turn, close);
      if (reach >= shoulderReach) return { turn, reach };
    }
  }
  return { turn: 0, reach: direct };
}
