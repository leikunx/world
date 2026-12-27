import { BoxGeometry, Matrix4 } from "three";
import type { Campus } from "./campus";
import { gradeAt } from "./campus-approaches";
import { walks } from "./walk-surfaces";

export type ChemistryStairPlan = {
  width: number;
  count: number;
  foot: number;
  landingFront: number;
  landingBack: number;
  landingWidth: number;
  top: number;
};

const stone = "#a49f94";
const treadEdge = "#c4beb3";
const masonry = "#d9d6ca";
const coping = "#b8b1a4";
const cheek = 0.26;
const guardHeight = 1.02;

// Shear a box along the flight so the coping meets the horizontal guards
// at a vertical joint and the openings retain their upright jambs.
function rake(height: number, length: number, slope: number) {
  const shape = new BoxGeometry(1, height, length).applyMatrix4(
    new Matrix4().makeShear(0, 0, 0, 0, 0, -slope),
  );
  shape.userData.openingArea = true;
  return shape;
}

function landingGuard(
  c: Campus,
  u: number,
  v: number,
  length: number,
  top: number,
  across: boolean,
) {
  const deck = walks(c);
  const width = across ? length : cheek;
  const depth = across ? cheek : length;
  c.box(u, top + 0.15, v, width, 0.3, depth, masonry);
  c.box(u, top + 0.77, v, width, 0.5, depth, masonry);
  c.box(u, top + 1.01, v, width + 0.025, 0.065, depth + 0.025, coping);
  const count = Math.ceil(length / 1.64);
  for (let i = 0; i <= count; i++) {
    const offset = (length - 0.15) * (i / count - 0.5);
    c.box(
      u + (across ? offset : 0),
      top + 0.41,
      v + (across ? 0 : offset),
      across ? 0.15 : cheek,
      0.26,
      across ? cheek : 0.15,
      masonry,
    );
  }
  deck.wall(c, u, v, width, depth, top - 0.3, top + guardHeight);
}

// The hall frame has an absolute height origin and points +Z toward the court.
export function chemistryStairs(c: Campus, plan: ChemistryStairPlan) {
  const { width, count, foot, landingFront, landingBack, landingWidth, top } = plan;
  const half = width / 2;
  const span = foot - landingFront;
  const run = span / count;
  const low = Math.min(
    ...Array.from({ length: 9 }, (_, i) => gradeAt(c, width * (i / 8 - 0.5), foot)),
  );
  const rise = (top - low) / count;
  const bottom = low - 0.34;
  const middle = (foot + landingFront) / 2;
  const midY = (top + low) / 2;
  const deck = walks(c);
  deck.flight(c, 0, foot, width, run, count, top, rise);
  deck.landing(
    c,
    0,
    (landingFront + landingBack) / 2,
    landingWidth,
    landingFront - landingBack,
    top,
  );

  const slope = (top - low) / span;
  const lowerEdge = rake(0.28, span, slope);
  const upperEdge = rake(0.5, span, slope);
  const cap = rake(0.065, span, slope);
  const bay = span / 8;
  const wideSlotPier = rake(0.26, bay - 0.45, slope);
  const narrowSlotPier = rake(0.26, bay - 0.26, slope);
  const endPier = rake(0.26, 0.13, slope);
  for (let i = 0; i < count; i++) {
    const v = landingFront + (i + 0.5) * run;
    const y = top - i * rise;
    c.box(0, (y + bottom) / 2, v, width, y - bottom, run, stone);
    c.box(0, y - 0.019, v + run / 2 + 0.002, width - 0.012, 0.038, 0.008, treadEdge);
    for (const side of [-1, 1]) {
      const u = side * (half + cheek / 2);
      // Collision follows each tread's barrier height. The continuous
      // outline protects the edge between the open rectangular slots.
      deck.wall(c, u, v, cheek, run, bottom, y + guardHeight);
      c.box(u, (y + bottom) / 2, v, cheek, y - bottom, run, masonry);
    }
  }
  for (const side of [-1, 1]) {
    const u = side * (half + cheek / 2);
    c.add(lowerEdge, u, midY + 0.13, middle, cheek, 1, 1, masonry);
    c.add(upperEdge, u, midY + 0.77, middle, cheek, 1, 1, masonry);
    c.add(cap, u, midY + 1.01, middle, cheek + 0.038, 1, 1, coping);

    // Framed slots toward the landing, with a solid lower end behind the palms.
    for (let j = 0; j < 8; j++) {
      const opening = j < 5 ? 0.45 : 0.26;
      const v = landingFront + (j + 0.5) * bay - opening / 2;
      const y = top - slope * (v - landingFront);
      c.add(j < 5 ? wideSlotPier : narrowSlotPier, u, y + 0.397, v, cheek, 1, 1, masonry);
    }
    for (const v of [landingFront + 0.065, foot - 0.065]) {
      const y = top - slope * (v - landingFront);
      c.add(endPier, u, y + 0.397, v, cheek, 1, 1, masonry);
    }
  }

  const frontWidth = (landingWidth - width) / 2;
  for (const side of [-1, 1]) {
    landingGuard(
      c,
      side * (half + frontWidth / 2),
      landingFront - cheek / 2,
      frontWidth,
      top,
      true,
    );
  }
  const flank = (side: number, end: number) =>
    landingGuard(
      c,
      side * (landingWidth / 2 - cheek / 2),
      (end + landingBack) / 2,
      end - landingBack,
      top,
      false,
    );
  flank(-1, landingFront);
  flank(1, 0);
  c.box(
    0,
    top - 0.15,
    (landingFront + landingBack) / 2,
    landingWidth,
    0.3,
    landingFront - landingBack,
    stone,
  );
  // The outer landing has a continuous plinth below its slab. The recessed
  // threshold shares the hall floor at the same elevation.
  c.support(0, top - 0.36, landingFront / 2, landingWidth, 0.42, landingFront, masonry);
}
