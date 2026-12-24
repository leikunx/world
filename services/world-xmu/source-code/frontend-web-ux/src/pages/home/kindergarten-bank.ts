import { shoreToe, shoreJamb } from "./haibin-bank";
import { clippedHeight, edgeOffset, type BankCut } from "./bank-surface";
import { distanceToSegment, map, type Outline } from "./geography";

// Local metres. The middle turn moves up to 2.7 m from the image trace
// so both mapped centrelines retain their road widths. See kindergarten.md.
export const retainingEdge: Outline = [
  [-192, 211.9],
  [-185, 217],
  [-181, 219],
  [-168, 226.45],
  [-150, 232.5],
  [-144, 235],
  [-138, 235.7],
  shoreToe,
];
export const bank: BankCut = { west: -212, east: -108, north: 180, south: 264, edgeZ };
export { edgeOffset };
// Two sections of each divided carriageway are in the footbridge view.
export const markedLane = (id: number, midpointX: number) =>
  (id === 1329802045 || id === 1329802046) && midpointX > bank.west && midpointX < bank.east;

// Clip along the back of the stone base. An uncut metre grid buries
// alternate panels on this slope. Keep the previous centre of the
// earth bank for the transition to the streets on either side.
const [toeX, toeZ] = shoreToe;
const toeSlope = (shoreJamb[1] - 0.19 - toeZ) / (shoreJamb[0] - toeX);
const midSlope = (248 - toeZ) / (bank.east - toeX);
const widening = (x: number) => Math.max(0, x - toeX) * (toeSlope - midSlope);
const trace: Outline = [[bank.west, 196], ...retainingEdge];
export function edgeZ(x: number) {
  if (x > toeX) return toeZ + (x - toeX) * toeSlope;
  for (let i = 1; i < trace.length; i++) {
    const [u, v] = trace[i]!;
    if (u < x) continue;
    const [a, b] = trace[i - 1]!;
    return b + ((v - b) * (x - a)) / (u - a);
  }
  return trace.at(-1)![1];
}

const lane = (id: number) => map.roads.find(([n]) => n === id)![3];
const upper = lane(129281220),
  lower = lane(1329802045);
type Sample = (x: number, z: number) => number;

// Extend each carriageway from its own fitted centre, never from a grid
// vertex across the cut. Points on a centreline keep their exact QP height.
function grade(path: Outline, x: number, z: number, sample: Sample) {
  let nearest = Infinity,
    px = x,
    pz = z;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1]!,
      [u, v] = path[i]!;
    const dx = u - a,
      dz = v - b;
    const f = Math.min(1, Math.max(0, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)));
    const cx = a + dx * f,
      cz = b + dz * f,
      d = (cx - x) ** 2 + (cz - z) ** 2;
    if (d < nearest) {
      nearest = d;
      px = cx;
      pz = cz;
    }
  }
  return sample(px, pz);
}

function profile(x: number, z: number, y: number, sample: Sample) {
  const eastRun = widening(x);
  const lip = edgeZ(x);
  // Both halves of the planted return meet at the foot of the slope.
  // Unlike the mural there is no vertical face between them.
  if (eastRun && Math.abs(z - lip) <= 2 * edgeOffset) {
    z = lip;
    y = sample(x, z);
  }
  const dz = z - lip + eastRun;
  const blend = Math.min(1, (16 - Math.abs(dz)) / 6, (x - bank.west) / 6, (bank.east - x) / 6);
  if (blend <= 0) return y;
  // Return to the vegetated banks beyond the exposed ends. At the wall
  // itself each side extends right to the lip, with no diagonal ramp.
  const run = Math.max((-192 - x) * 0.58, eastRun);
  const side = run ? Math.min(1, Math.max(0, 0.5 + dz / (2 * run))) : Number(dz > 0);
  const deck = side < 1 ? grade(upper, x, z, sample) : 0;
  const road = side > 0 ? grade(lower, x, z, sample) : 0;
  return y + (deck * (1 - side) + road * side - y) * blend;
}

// At the planted ends of the wall the bank narrows to a point, and the
// analytic slope bends sharply within a metre. Sample the actual clipped
// triangle there, including the last partial row that meets the wall.
export function bankHeight(x: number, z: number, y: number, sample: Sample) {
  const dz = z - edgeZ(x);
  if (Math.abs(dz + widening(x)) >= 18) return y;
  const south = dz > 0;
  const path = south ? lower : upper;
  if (
    (Number.isInteger(x) && (Number.isInteger(z) || Math.abs(dz) <= 2 * edgeOffset)) ||
    path.some((p, i) => i > 0 && distanceToSegment(x, z, path[i - 1]!, p) <= (south ? 6 : 3.5))
  )
    return profile(x, z, y, sample);

  return clippedHeight(x, z, south, sample, edgeZ, profile);
}
