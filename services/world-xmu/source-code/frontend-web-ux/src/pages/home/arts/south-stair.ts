import { terrainHeight } from "../relief";
import { base, frame, ivory, plaza, stone, type Site } from "./frame";

const treads = "#bdb9ad";
const metal = "#57534d";
const galleryTop = 5.243;
const width = 2.9;
const footX = -13.9;
const footZ = 50.9;
const turnZ = 47.18;
const backZ = turnZ - width;
const turnY = 2.08;
const secondX = footX + width / 2;
const secondRun = 0.305;
const secondCount = 18;
const topX = secondX + secondRun * secondCount;
const galleryEnd = 43.82;
const innerRail = -3.42;

// Local -Z is uphill. The stair edges used by walking match the drawn risers.
function concreteFlight(s: Site, y: number, top: number, run: number, count: number) {
  const rise = (top - y) / count;
  const length = run * count;
  const rake = Math.atan2(top - y, length);
  const span = Math.hypot(length, top - y);
  const middle = (top + y) / 2;
  s.floor.flight(s.c, 0, 0, width, run, count, base + top, rise, 1);
  s.c.box(0, middle - 0.115, -length / 2, width, 0.29, span, ivory, 0, 0, rake);
  for (let j = 0; j < count; j++) {
    const h = y + (j + 1) * rise;
    const z = -j * run;
    s.box(0, z - run / 2, width, run, h - rise - 0.055, h, treads);
    s.box(0, z - 0.032, width, 0.036, h, h + 0.004, stone);
  }

  for (const x of [-width / 2 + 0.068, width / 2 - 0.068]) {
    for (const h of [0.36, 0.67, 1.04]) {
      s.c.box(x, middle + h, -length / 2, 0.047, 0.044, span, metal, 0, 0, rake);
    }
    for (let j = 0; j < count; j += 3) {
      const z = -(j + 0.35) * run;
      const h = y + (j + 1) * rise;
      s.box(x, z, 0.055, 0.055, h, y + (j + 0.35) * rise + 1.063, metal);
    }
    for (let j = 0; j < count; j += 4) {
      const end = Math.min(j + 4, count);
      s.block(x, (-(j + end) * run) / 2, 0.07, (end - j) * run, y + j * rise, y + end * rise + 1.1);
    }
  }
}

// Photo 06 locates the rising stair beside the western flank of the bow.
// Photo 10 supplies comparable pale concrete and dark horizontal rails.
// The grade, folded route and connection to the plaza are game estimates.
export function seaStair(s: Site) {
  const west = s.axes;
  const foot = frame(west, footX, footZ);
  const low = terrainHeight(foot.x, foot.z) - base;
  const left = footX - width / 2;
  s.slab(left, secondX, footZ, footZ + 0.38, low, 1, treads, 0.18);
  s.at(foot);
  concreteFlight(s, low, turnY, (footZ - turnZ) / 12, 12);
  s.at(west);
  s.slab(left, secondX, backZ, turnZ, turnY, 1, treads, 0.29);
  s.zone(left, secondX, backZ, turnZ, turnY, "临海外梯 · 转折平台", undefined, true);
  s.rail(left + 0.07, secondX, backZ + 0.07, turnY, 0.13);
  s.vertical(left + 0.07, backZ + 0.07, turnZ, turnY, 0.13);
  s.wall(left + 0.39, backZ + 0.39, 0.61, 0.61, -0.21, turnY - 0.29, ivory);

  s.at(frame(west, secondX, (backZ + turnZ) / 2, -Math.PI / 2));
  concreteFlight(s, turnY, plaza, secondRun, secondCount);
  s.at(west);
  s.slab(topX, innerRail + 0.08, galleryEnd - 0.025, turnZ, plaza, 2, treads, 0.28);
  s.zone(topX, innerRail, galleryEnd, turnZ, plaza, "临海外梯 · 观海平台", undefined, true);
  s.rail(topX, innerRail, turnZ - 0.06, plaza, 0.13);
  s.vertical(innerRail, galleryEnd, turnZ, plaza, 0.13);
  s.vertical(topX + 0.065, galleryEnd, backZ + 0.03, plaza, 0.13);
  s.wall(-4.49, 46.42, 0.72, 0.72, -0.22, plaza - 0.28, ivory);

  // The existing west gallery slab and parapet continue north from the stair.
  // Use the strip outside the columns and window bank, then cross the short
  // joint at the plaza without cutting the gallery or its glazing.
  const endAtPlaza = 7.2;
  const outerRail = -6.66;
  s.floor.landing(
    s.c,
    (outerRail + innerRail) / 2,
    (endAtPlaza + galleryEnd) / 2,
    innerRail - outerRail,
    galleryEnd - endAtPlaza,
    base + galleryTop,
    2,
  );
  s.block(-7.02, 25.51, 0.696, 36.62, galleryTop, 6.503);
  s.vertical(innerRail, 7.56, galleryEnd, galleryTop, 0.13);
  s.rail(outerRail, -5.05, endAtPlaza + 0.03, galleryTop, 0.13);
  s.slab(-5.07, -2.89, 6.82, 7.25, plaza, 2, treads, 0.24);
}
