import { chemistryWalk } from "./chemistry-fronts";
import { hallPoint } from "./chemistry-plan";
import type { Point } from "./game";
import type { Outline, Pair } from "./geography";
import { luStart } from "./lu-approach";

const pair = ({ x, z }: Point): Pair => [x, z];
const front = chemistryWalk("b382394")!.walk;

export const chemistryGroundPaths: Outline[] = [
  [
    pair(hallPoint(24, 4.2)),
    pair(hallPoint(24, -21.4)),
    // Open ground between the two modeled walls, west of the chemistry wing.
    [-1093.05, -433],
    [-1093.05, -453.5],
  ],
  // Both public entrances face the same northern forecourt.
  [pair(luStart), [front[0]!, front[1]!]],
];
