import { MathUtils } from "three";
import { boreRadius } from "./mural-space";
import { tunnelFloor, tunnelYaw, tunnelZ } from "./relief";

const acrossX = Math.sin(tunnelYaw);
const acrossZ = Math.cos(tunnelYaw);

export function tunnelLensRadius(near: number, fov: number, aspect: number) {
  const halfHeight = Math.tan(MathUtils.degToRad(0.5 * fov));
  return near * Math.hypot(1, halfHeight, halfHeight * aspect);
}

// Project the walking rigs' bounding cylinder toward the near plane. The
// long mecha blades need their own clearance, including when seen from the side.
export function tunnelBodyGap(near: number, vertical: number, mech: boolean) {
  const radius = mech ? 2.16 : 0.98;
  const extent = vertical < 0 ? 1.58 : mech ? 0.88 : 0.42;
  const slope = Math.hypot(1, vertical);
  return near / slope + (radius + extent * Math.abs(vertical)) / (slope * slope);
}

// When the player is at an edge, taper the boom before it turns across the
// wall. A nearly parallel ray can otherwise lose metres in one input step.
export function tunnelBoomLimit(x: number, z: number, dx: number, dz: number, ideal: number) {
  const offset = (z - tunnelZ(x)) * acrossZ;
  const proximity = MathUtils.smoothstep(Math.abs(offset), 1.65, 3.52);
  const inward = -(dx * acrossX + dz * acrossZ) * Math.sign(offset);
  const room = MathUtils.smoothstep(inward, 0.12, 0.88);
  return MathUtils.lerp(ideal, MathUtils.lerp(0.28, ideal, room), proximity);
}

function wallClearance(height: number, radius: number) {
  return Math.min(3.52 * acrossZ, boreRadius(height + radius) - radius - 0.045);
}

export function tunnelLensBlocked(x: number, y: number, z: number, radius: number) {
  const height = y - tunnelFloor;
  return (
    // Keep the standing view below the light rack and clear of the kerb.
    height <= Math.max(0.3, radius) ||
    height >= Math.min(3.94, 4.71 - radius) ||
    Math.abs(z - tunnelZ(x)) * acrossZ >= wallClearance(height, radius)
  );
}

// The bore is convex, so the sweep from its inset pivot has a single
// boundary. Refine only when the far end hits the shell.
export function tunnelReach(ideal: number, blocked: (reach: number) => boolean) {
  if (!blocked(ideal)) return ideal;
  let low = 0;
  let high = ideal;
  for (let i = 0; i < 9; i++) {
    const middle = (low + high) * 0.5;
    if (blocked(middle)) high = middle;
    else low = middle;
  }
  return low;
}

export function tunnelPivot(x: number, y: number, z: number, radius: number) {
  const offset = (z - tunnelZ(x)) * acrossZ;
  const edge = wallClearance(y - tunnelFloor, radius) - 0.015;
  const shift = Math.max(-edge, Math.min(edge, offset)) - offset;
  return { x: x + shift * acrossX, z: z + shift * acrossZ };
}
