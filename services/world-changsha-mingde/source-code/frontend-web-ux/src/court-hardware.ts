import { laterBend } from "./edition";
import { courtRows } from "./field-plan";

// Facing is given by the court, not by the support. Two opposing baskets
// share the strip halfway between rows in the current field photograph.
// Keep the glass and rims fixed so existing shots and camera marks agree.
export function endHardware(center: number, side: number) {
  const joint = center + side * 16;
  const shared = laterBend && Math.abs(joint) < 64;
  const foot = shared ? joint : center + side * 15.2;
  const glass = center + side * 12.8;
  return {
    foot,
    glass,
    shared,
    buildBase: !shared || side === 1,
    depth: shared ? 2.04 : 1.52,
    reach: Math.abs(foot - glass),
  };
}

// One floodlight standard by the east sideline of each pair of courts.
// The image establishes the two tiers and four heads, not the exact
// number of standards, their heights or their surveyed positions.
export const floodlights = laterBend ? courtRows.map((z) => ({ x: 17.95, z, height: 8.75 })) : [];
export const floodHeads = [
  [-1, 0.25, 0.47],
  [1, 0.25, 0.47],
  [-1, 0.92, 0.83],
  [1, 0.92, 0.83],
] as const;
