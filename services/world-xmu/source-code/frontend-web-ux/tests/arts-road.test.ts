import { expect, test } from "bun:test";
import { artsArrival } from "../../backend-service/landmarks";
import { Game, groundLevel, type Point } from "../src/pages/home/game";
import { artsApproach } from "../src/pages/home/haibin-plan";
import { surfaceHeight } from "../src/pages/home/paving";
import { terrainHeight } from "../src/pages/home/relief";
import passage from "../../../test/dataset/415-低位题名柱廊和架空车道/07-测试用例/穿院导航.json";
import { artsWalk, onArtsLawn } from "../src/pages/home/arts-plan";
import { walkClear, walkingSurvey } from "../src/pages/home/walking-route";
import { campusGame } from "./campus-fixture";

function checkApproach(game: Game, drive: Point[]) {
  for (let i = 1; i < drive.length; i++) {
    const a = drive[i - 1]!,
      b = drive[i]!;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    const gradeIntervals = Math.ceil(20 * length);
    let previousHeight = terrainHeight(a.x, a.z);
    for (let step = 1; step <= gradeIntervals; step++) {
      const fraction = step / gradeIntervals;
      const x = a.x + dx * fraction,
        z = a.z + dz * fraction;
      const height = terrainHeight(x, z);
      const drop = previousHeight - height;
      if (drop < -0.0001 || (drop * gradeIntervals) / length >= 0.06)
        throw new Error(`Approach grade out of range at (${x.toFixed(2)}, ${z.toFixed(2)})`);
      previousHeight = height;
    }
    const intervals = Math.ceil(length);
    for (let step = 0; step <= intervals; step++) {
      const fraction = step / intervals;
      for (const offset of [-1.2, 0, 1.2]) {
        const x = a.x + dx * fraction - (dz / length) * offset;
        const z = a.z + dz * fraction + (dx / length) * offset;
        const y = groundLevel(x, z);
        if (
          surfaceHeight(x, z) <= 0 ||
          game.solid(x, z, 0.34) ||
          game.walks?.blocked(x, z, y + 0.04, y + 1.78, 0.34)
        )
          throw new Error(`Paved lane obstructed at (${x.toFixed(2)}, ${z.toFixed(2)})`);
      }
    }
  }
}

test("西院引道坡度平缓，车道两侧无障碍物", () => {
  const drive = artsApproach[3].map(([x, z]) => ({ x, z }));
  checkApproach(campusGame(false), drive);
});

test("415 · the flat passage and the east bend form a continuous two-way public path", () => {
  const game = campusGame(true);
  const plan = walkingSurvey(game);
  const line = [artsArrival, ...artsWalk.slice(0, 5)];
  for (const [i, anchor] of passage.通道中线.entries()) {
    expect(line[i + 1]!.x).toBeCloseTo(anchor[0]!, 2);
    expect(line[i + 1]!.z).toBeCloseTo(anchor[1]!, 2);
  }
  const [u, v] = passage.东支路折点;
  expect(line[3]).toEqual({ x: u!, z: v! });
  const [x, z] = passage.右转后道路;
  expect(line[4]).toEqual({ x: x!, z: z! });
  for (let i = 1; i < line.length; i++) {
    expect(walkClear(plan, line[i - 1]!, line[i]!, false, true)).toBe(true);
    expect(walkClear(plan, line[i]!, line[i - 1]!, false, true)).toBe(true);
  }
  const lawn = { x: 530, z: 420 };
  expect(onArtsLawn(lawn.x, lawn.z)).toBe(true);
  expect(walkClear(plan, line[2]!, lawn)).toBe(true);
  expect(walkClear(plan, line[2]!, line[5]!, false, true)).toBe(false);
  expect(walkClear(plan, line[5]!, line[2]!, false, true)).toBe(false);
});
