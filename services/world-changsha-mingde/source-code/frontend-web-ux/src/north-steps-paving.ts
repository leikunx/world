import { deckTop, northHalf, northV, stairOuter } from "./field-plan";
import { offset, track } from "./fixtures";
import { line, pathWidth, type Point } from "./site";

export const northStepsPavingDepth = 0.16;

function slab(start: Point, end: Point, width: number, top: number, overlap = 0) {
  const dx = end[0] - start[0],
    dz = end[1] - start[1];
  return {
    x: (start[0] + end[0]) / 2,
    z: (start[1] + end[1]) / 2,
    length: Math.hypot(dx, dz) + overlap,
    width,
    top,
    angle: -Math.atan2(dz, dx),
  };
}

const [sharedNode, courtCorner, approach] = line(470178192);
const width = pathWidth("footway");
const walkTop = 0.075;

// Keep the existing stair mouth flush with its landing. The mapped upper
// approach follows the north court edge to the shared node with way 470178230.
// The lower slabs sit below the court apron and have staggered top faces.
export const northStepsPaving = [
  slab(offset(track, stairOuter, northV), offset(track, 52, northV), 2 * northHalf, deckTop),
  slab(approach!, courtCorner!, width, walkTop + 0.008, 0.04),
  slab(courtCorner!, sharedNode!, width, walkTop, 0.04),
];
