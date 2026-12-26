import { walks } from "./covered-plan";
import { offset, type Frame } from "./fixtures";
import type { Builder } from "./kit";
import { line } from "./site";

const way = line(470178187);
const [eastX, eastZ] = way[0]!;
const [westX, westZ] = way[1]!;
const dx = eastX - westX;
const dz = eastZ - westZ;
const frame: Frame = [(eastX + westX) / 2, (eastZ + westZ) / 2, -Math.atan2(dz, dx)];

// The dark branch meets the main roof and the arts hall ramp in 026b4b83bf90,
// 507a2d808280 and 24ba3fa3bc09. The section and bearings are estimates.
export const artsSideRoof = {
  x: frame[0],
  z: frame[1],
  yaw: frame[2],
  length: Math.hypot(dx, dz),
  width: 3.18,
  beamBottom: 3.64,
  panelBottom: 3.83,
  top: 3.95,
};

// The existing ramp handrails contain both post footprints. The eastern
// end bears on a ledger between the main walk's existing west piers.
const bearings = [
  { x: 44.9, edge: -1.51 },
  { x: 48.43, edge: 1.51 },
];
const mainWalk = walks[1];
const ledgerX = mainWalk.x - mainWalk.half;

export function renderArtsSideShelter(b: Builder) {
  const { x, z, yaw, length, width, beamBottom, panelBottom, top } = artsSideRoof;
  const frameColor = 0x514e49;
  const beamHeight = panelBottom - beamBottom;
  b.box(0x54545a, x, panelBottom, z, length, top - panelBottom, width, yaw, "roof");
  for (const edge of [-1.51, 1.51]) {
    const [u, v] = offset(frame, 0, edge);
    b.box(frameColor, u, beamBottom, v, length, beamHeight, 0.12, yaw);
  }
  for (const { x: bearing, edge } of bearings) {
    const [u, v] = offset(frame, bearing - x, edge);
    b.box(frameColor, u, 0.02, v, 0.11, beamBottom - 0.02, 0.11, yaw);
  }
  for (const at of [42.2, ...bearings.map(({ x }) => x), 52.4, ledgerX]) {
    const [u, v] = offset(frame, at - x, 0);
    b.box(frameColor, u, beamBottom, v, 0.15, beamHeight, width, yaw);
  }
  b.box(frameColor, ledgerX, 3.74, mainWalk.z + 5.5 * mainWalk.step, 0.16, 0.18, mainWalk.step);
}
