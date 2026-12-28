import { post, type Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { terrainHeight } from "./relief";

type Court = [west: number, east: number, north: number, south: number];

// The two plaza heights agree with the current terrain. Use the existing
// climb between them and mark the paving courses at the changes of grade.
// The construction records do not locate the real paving boundaries.
const northJoints = [803.8, 852, 875.5, 897] as const;
// Keep the paving just inside the current granite boundary and its eastern
// turn. These are game geometry offsets from perimeter-lines.ts.
const northEdge = (x: number) => 184.56 - ((x - 801) * 1.261) / 145;
const northCourtSouth = 199.4;
const eastCorner = 961;
const eastWingNorth = 197.3;
const eastWingBend = 204.5;
const eastWingSouth = 226;
const eastInsideTurn = 956;

function course(paving: GradedPaving, [west, east, north, south]: Court, across = false) {
  paving.strip(
    [
      [west, north],
      [west, south],
      [east, south],
      [east, north],
    ],
    (west + east) / 2,
    (north + south) / 2,
    across ? Math.PI / 2 : 0,
    across ? east - west : south - north,
    0,
    1,
  );
}

export function filmNorthCourt(c: Campus) {
  const paving = new GradedPaving(c);
  for (let i = 0; i < northJoints.length - 1; i++) {
    const west = northJoints[i]!,
      east = northJoints[i + 1]!,
      middle = (west + east) / 2;
    paving.strip(
      [
        [west, northEdge(west)],
        [west, northCourtSouth],
        [east, northCourtSouth],
        [east, northEdge(east)],
      ],
      middle,
      (northEdge(middle) + northCourtSouth) / 2,
      i === 1 ? Math.PI / 2 : 0,
      i === 1 ? east - west : northCourtSouth - northEdge(middle),
      0,
      1,
    );
  }
  // Narrow the court toward the east wing and meet its return squarely.
  paving.strip(
    [
      [897, northEdge(897)],
      [897, northCourtSouth],
      [951, eastWingNorth],
      [951, 190.35],
    ],
    924,
    192.3,
    0,
    14.2,
    0,
    1,
  );
  paving.strip(
    [
      [951, 190.35],
      [951, eastWingNorth],
      [eastInsideTurn, eastWingNorth],
    ],
    953.5,
    193.8,
    0,
    7,
    0,
    1,
  );
  paving.finish();
}

export function filmSouthCourt(c: Campus) {
  const paving = new GradedPaving(c);
  course(paving, [803.8, 810.25, northCourtSouth, 241.3], true);
  course(paving, [803.8, 885.6, 241.3, 259.8]);
  paving.finish();
}

export function filmEastCourt(c: Campus, u: number, v: number) {
  const paving = new GradedPaving(c);
  paving.strip(
    [
      [951, eastWingNorth],
      [951, eastWingBend],
      [eastCorner, eastWingBend],
      [eastInsideTurn, eastWingNorth],
    ],
    955,
    200.9,
    Math.PI / 2,
    10,
    0,
    1,
  );
  course(paving, [951, eastCorner, eastWingBend, eastWingSouth], true);
  course(paving, [910.8, eastCorner, eastWingSouth, 245.8]);
  course(paving, [946.8, eastCorner, 245.8, 259.5], true);
  paving.finish();

  // The tree stays on its existing in-game anchor. Its low masonry bed
  // follows the model ground here, independent of the surveyed plaza datum.
  const root = c.project(u, v);
  const rootHeight = terrainHeight(root.x, root.z);
  const base = c.base;
  const width = 13.6,
    depth = 7.7,
    top = 0.77,
    edge = 0.42;
  c.base = rootHeight;
  c.box(u, top - 0.14, v, width - 2 * edge, 0.27, depth - 2 * edge, "#6d684a");
  for (const sign of [-1, 1]) {
    const x = u + (sign * (width - edge)) / 2;
    const z = v + (sign * (depth - edge)) / 2;
    c.support(x, top / 2, v, edge, top, depth - 2 * edge, "#99958a");
    c.support(u, top / 2, z, width, top, edge, "#a39e91");
    c.box(x, top + 0.045, v, edge + 0.045, 0.09, depth - 2 * edge, "#bab4a5");
    c.box(u, top + 0.045, z, width + 0.044, 0.09, edge + 0.045, "#bab4a5");
  }
  c.solid(u, v, width + 0.044, depth + 0.044, top + 0.12, true, rootHeight + top + 0.09);
  c.base = rootHeight + top - 0.025;
  c.add(post, u, 2.15, v, 0.65, 4.34, 0.6, "#675541");
  c.crown(u, v, 2.53, 4.63);
  c.base = base;
}
