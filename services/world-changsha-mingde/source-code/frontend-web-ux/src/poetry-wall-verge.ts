import { laterBend } from "./edition";
import { offset, versePath, type Frame } from "./fixtures";
import { shrub } from "./grove";
import type { Builder } from "./kit";
import { line } from "./site";

// 046 / 073. The photographs show a low hedge between the wall and the lane.
// The aerial constrains the two planted runs and the opening at the dormitory branch.
export function poetryWallVerge(b: Builder) {
  if (!laterBend) return;
  const [x, z] = versePath.at(-2)!;
  const [endX, endZ] = versePath.at(-1)!;
  const yaw = -Math.atan2(endZ - z, endX - x);
  const wall: Frame = [x, z, yaw];
  const [branchX, branchZ] = line(470178201)[0]!;
  const branch = (branchX - x) * Math.cos(yaw) - (branchZ - z) * Math.sin(yaw);
  const bedOffset = 0.66;
  const bedTop = 0.117;
  for (const [start, end] of [
    [6.25, branch - 5.75],
    [branch + 5.75, 68.75],
  ] as const) {
    b.path(
      0x637746,
      offset(wall, start, bedOffset),
      offset(wall, end, bedOffset),
      0.82,
      bedTop,
      0.13,
      "grass",
    );
    const count = Math.ceil((end - start) / (b.low ? 0.69 : 0.6));
    for (let i = 0; i <= count; i++) {
      const [u, v] = offset(wall, start + ((end - start) * i) / count, 0.61);
      shrub(
        b,
        u,
        bedTop - 0.035,
        v,
        0.27 + 0.011 * Math.sin(i),
        0.235,
        i % 3 ? 0x526c34 : 0x687f38,
      );
    }
  }
}
