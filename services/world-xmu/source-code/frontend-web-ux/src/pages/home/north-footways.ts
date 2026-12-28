import type { Campus } from "./campus";
import { northHousing } from "./east-plan";
import type { Pair } from "./geography";
import { GradedPaving } from "./graded-paving";
import { frameAt } from "./lot-kit";
import { northMeeting } from "./north-meetings";
import { mitres } from "./reservoir-paving";

const [staffX, staffZ, staffYaw, , staffDepth] = northHousing[5]!;
const staffEdge = frameAt(staffX, staffZ, staffYaw)(0, staffDepth / 2 + 8.7);

function porch(index: number): Pair {
  const { x, z } = northMeeting(index)!;
  return [x, z];
}

// Connect the existing game-model landings to adjacent pavement. The ninth
// block skirts the planting and wall. The eleventh and twelfth meet
// the pedestrian strip inside the Xili gate.
export const northFootwayRoutes: { block: number; width: number; line: Pair[] }[] = [
  { block: 6, width: 1.7, line: [staffEdge, [1016.53, -229.7]] },
  { block: 8, width: 1.7, line: [porch(7), [852, -270.6], [884.6, -269.4]] },
  {
    block: 9,
    width: 1.7,
    line: [porch(8), [845.355, -204.436], [845.855, -202.936], [850.855, -197.936]],
  },
  { block: 10, width: 1.7, line: [porch(9), [1027.4, -188.9], [1034.3, -175.3]] },
  { block: 11, width: 1.7, line: [porch(10), [1067.749, -147.452]] },
  { block: 12, width: 1.45, line: [porch(11), [1063.21, -137.927], [1066.71, -145.927]] },
  { block: 13, width: 1.7, line: [porch(12), [811.3, -403], [814, -382.4]] },
];

export function northFootways(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const paving = new GradedPaving(c);
  for (const { width, line } of northFootwayRoutes) {
    const corners = mitres(line).map(([nx, nz], i): [Pair, Pair] => {
      const [x, z] = line[i]!;
      const half = width / 2;
      return [
        [x - nx * half, z - nz * half],
        [x + nx * half, z + nz * half],
      ];
    });
    let offset = 0;
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1]!;
      const [u, v] = line[i]!;
      const [left, right] = corners[i - 1]!;
      const [nextLeft, nextRight] = corners[i]!;
      paving.strip(
        [left, right, nextRight, nextLeft],
        x,
        z,
        Math.atan2(z - v, u - x),
        width,
        offset,
        1,
      );
      offset += Math.hypot(u - x, v - z);
    }
  }
  paving.finish();
}
