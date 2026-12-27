import { approach } from "./campus-approaches";
import { type Campus, post } from "./campus";
import { terrainHeight } from "./relief";
import { walks } from "./walk-surfaces";
import {
  clearUnderstorey,
  drawOutcrop,
  drawOverheadCrowns,
  graniteTread,
  outcropBounds,
  wulaoScenery,
} from "./wulao-scenery";

// The photo shows granite flights, a handrail on the downhill right and
// rounded outcrops on the left. Spacing is fitted to the existing DEM.
const x = -849,
  foot = -929,
  flights = 8,
  count = 18,
  run = 0.38,
  rest = 0.86;
const length = run * count + rest,
  head = foot - flights * length;
export function aboveWulaoPath(east: number, south: number, radius: number) {
  return Math.abs(east - x) < radius + 2.4 && south > head - radius && south < foot + radius;
}

const tints = ["#aaa9a1", "#b1b0a7", "#bab9af", "#a8aaa2", "#b3b5ad"];

export function wulaoPath(c: Campus) {
  const surfaces = walks(c);
  const { stone, shrubs, crown } = wulaoScenery(c.high);
  const rocks = Array.from({ length: flights }, (_, i) => {
    if (i === 2 || i === 6) return;
    const east = x + 3.6;
    const south = foot - i * length - 3.7 + Math.sin(2.3 * i) * 1.18;
    return {
      x: east,
      y: terrainHeight(east, south),
      z: south,
      w: 2.19,
      h: 2.31 + 0.82 * Math.sin(i * 1.82),
      d: 3.12 + 1.21 * Math.cos(i * 1.81),
      roll: 0.21 * Math.sin(i),
      pitch: 0.36 * Math.cos(i),
    };
  });
  const rockBounds = rocks.flatMap((rock) => (rock ? [outcropBounds(stone, rock)] : []));
  const { min, max } = shrubs.boundingBox!;
  const shrubRadius = Math.hypot(Math.max(-min.x, max.x), Math.max(-min.z, max.z));
  const width = 3.35,
    edge = x - 1.58;
  const rail = "#615f53";
  const cap = (z: number) => terrainHeight(x + width / 2, z) + 0.018;
  const start = c.game.obstacles.length;
  // Split the initial rise from the lower edge of the sloping terrain.
  approach(c, x, foot, foot + 1.45, width, cap(foot), 4, "#bcbcb6");
  for (let i = 0; i < flights; i++) {
    const front = foot - i * length,
      back = front - length,
      top = cap(back),
      bottom = cap(front);
    const rise = (top - bottom) / count;
    surfaces.flight(c, x, front, width, run, count, top, rise);
    surfaces.landing(c, x, back + rest / 2, width, rest, top);
    for (let j = 0; j < count; j++) {
      const y = bottom + (j + 1) * rise,
        z = front - (j + 0.5) * run;
      const weather = 0.5 + 0.49 * Math.sin(i * 76.5 + j * 12.19);
      const tint = tints[Math.floor(weather * tints.length)]!;
      c.box(x, y - 0.375, z, width, 0.75, run + 0.004, tint);
      c.add(graniteTread, x, y + 0.006, z, width, 1, run + 0.004, tint);
      c.box(x, y - 0.021, z + run / 2, width, 0.042, 0.024, "#b3b5aa");
    }
    c.box(x, top - 0.375, back + rest / 2, width, 0.75, rest - 0.004, "#a19d93");
    c.add(graniteTread, x, top + 0.006, back + rest / 2, width, 1, rest - 0.004, "#adaea1");
    // Follow each run and its landing continuously. Span posts on the
    // nosings, not the raw ground, so the rail never hangs above a step.
    const slope = Math.atan2(top - bottom, count * run);
    for (let j = 0; j <= count; j += 3) {
      c.add(post, edge, bottom + j * rise + 0.493, front - j * run, 0.045, 1.046, 0.045, rail);
    }
    for (const h of [0.57, 1.02]) {
      c.box(
        edge,
        (bottom + top) / 2 + h,
        front - (count * run) / 2,
        0.074,
        0.074,
        Math.hypot(count * run, top - bottom) + 0.02,
        rail,
        0,
        0,
        slope,
      );
      c.box(edge, top + h, back + rest / 2, 0.074, 0.074, rest + 0.01, rail);
    }
    // The entire foliage silhouette clears the enclosing rock bounds
    // and walking strip. Keep variability local to this path.
    for (const side of [-1, 1]) {
      const n = c.high ? 6 : 4;
      for (let k = 0; k < n; k++) {
        const phase = side * (i * 19.21 + k * 7.82);
        const u = x + side * (4.02 + 0.97 * Math.sin(phase * 0.617));
        const v = front - ((k + 0.4) * length) / n;
        const h = 1.29 + 0.58 * Math.cos(phase * 0.867);
        const spread = 0.92 * h;
        const radius = spread * shrubRadius;
        if (Math.abs(u - x) < width / 2 + radius + 0.22) continue;
        if (!clearUnderstorey(rockBounds, u, v, radius)) continue;
        c.add(shrubs, u, terrainHeight(u, v), v, spread, h, spread, "#ffffff", phase);
      }
    }
    const rock = rocks[i];
    if (rock) {
      drawOutcrop(c, stone, rock, i % 2 ? "#aaa9a2" : "#b7b6af");
      c.solid(rock.x, rock.z, 3.68, rock.d * 1.6, rock.h);
    }
  }
  drawOverheadCrowns(c, crown);
  c.add(post, edge, cap(head) + 0.493, head, 0.045, 1.046, 0.045, rail);
  c.solid(edge, (foot + head) / 2, 0.12, foot - head, 1.08);
  // Light granite breaks through the forest in the aerial and foothill views.
  for (const [east, south, w, h, d] of [
    [-786, -1087, 22, 18, 15],
    [-800, -1093, 13, 14, 11],
    [-910, -1001, 13, 14, 9],
    [-954, -1070, 17, 16, 12],
    [-749, -1040, 14, 12, 11],
    [-806, -972, 9, 11, 9],
  ] as const) {
    const y = terrainHeight(east, south);
    c.add(stone, east, y, south, w, h * 1.24, d, "#a9a69d", Math.sin(east) * 0.48, -0.21, 0.12);
    c.solid(east, south, w * 1.56, d * 1.56, h);
  }
  c.markMovedObstacles(start);
}
