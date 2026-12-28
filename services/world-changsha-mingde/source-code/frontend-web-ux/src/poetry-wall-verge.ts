import { poetryWallBeds, poetryWallBedTop, poetryWallFrame } from "./campus-rows";
import { laterBend, revisedGround } from "./edition";
import { offset } from "./fixtures";
import { shrub } from "./grove";
import type { Builder } from "./kit";

function vergeShrub(b: Builder, station: number, y: number, i: number) {
  const [x, z] = offset(poetryWallFrame, station, 0.61);
  shrub(b, x, y, z, 0.27 + 0.011 * Math.sin(i), 0.235, i % 3 ? 0x526c34 : 0x687f38);
}

// 046 / 073. Ground photographs show a low hedge beside the wall. The
// dormitory branch meets the ring road on the far side of this verge.
export function poetryWallVerge(b: Builder) {
  if (!laterBend) return;
  const bedOffset = 0.66;
  for (const [start, end] of poetryWallBeds) {
    b.path(
      0x637746,
      offset(poetryWallFrame, start, bedOffset),
      offset(poetryWallFrame, end, bedOffset),
      0.82,
      poetryWallBedTop,
      0.13,
      "grass",
    );
    const count = Math.ceil((end - start) / (b.low ? 0.69 : 0.6));
    for (let i = 0; i <= count; i++)
      vergeShrub(b, start + ((end - start) * i) / count, poetryWallBedTop - 0.035, i);
  }
  if (revisedGround) {
    const start = poetryWallBeds[0][1];
    const end = poetryWallBeds[1][0];
    const count = Math.ceil((end - start) / 0.46);
    // The aerial obscures this strip. Continue the photographed low hedge at
    // grade, estimating its placement between the existing planted ends.
    for (let i = 1; i < count; i++)
      vergeShrub(b, start + ((end - start) * i) / count, 0.045, i - 1);
  }
}
