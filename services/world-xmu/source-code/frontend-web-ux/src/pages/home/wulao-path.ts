import { MeshLambertMaterial } from "three";
import { canopy } from "./plants";
import { approach } from "./campus-approaches";
import { type Campus, post, ridge } from "./campus";
import { terrainHeight } from "./relief";
import { walks } from "./walk-surfaces";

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

// The campus sphere has a horizontal masonry texture. A weathered granite
// surface has broad fractures and chipped faces instead. Reuse one shape.
function outcrop() {
  const rock = ridge.clone();
  const points = rock.getAttribute("position");
  for (let i = 0; i < points.count; i++) {
    const a = points.getX(i),
      b = points.getY(i),
      d = points.getZ(i);
    const r = 0.91 + 0.062 * Math.sin(7 * a + 4 * b) * Math.cos(3 * b - 6 * d);
    points.setXYZ(i, a * r, Math.min(b * r, 0.68 + 0.14 * a - 0.16 * d), d * r);
  }
  rock.computeVertexNormals();
  rock.userData.finish = new MeshLambertMaterial();
  return rock;
}
let granite: ReturnType<typeof outcrop> | undefined;

export function wulaoPath(c: Campus) {
  const surfaces = walks(c);
  const stone = (granite ??= outcrop());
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
      c.box(x, y - 0.375, z, width, 0.75, run + 0.004, j % 3 ? "#bcbcb6" : "#b4b5ae");
      c.box(x, y - 0.021, z + run / 2, width, 0.042, 0.024, "#d4d4cb");
    }
    c.box(x, top - 0.375, back + rest / 2, width, 0.75, rest - 0.004, "#a19d93");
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
    // Interrupt the rock edge with pockets of understory. This local
    // variation must not advance the shared campus vegetation seed.
    for (const side of [-1, 1]) {
      const n = c.high ? 7 : 4;
      for (let k = 0; k < n; k++) {
        const phase = side * (i * 19.21 + k * 7.82);
        const u = x + side * (3.86 + 1.19 * Math.sin(phase * 0.617)),
          v = front - ((k + 0.4) * length) / n;
        const h = 1.53 + 0.76 * Math.cos(phase * 0.867);
        for (let j = 0; j < 3; j++)
          c.add(
            canopy,
            u,
            terrainHeight(u, v) + h * 0.4,
            v,
            1.62 * h,
            1.31 * h,
            1,
            Math.cos(phase) > 0.3 ? "#779552" : "#466734",
            phase + 1.13 * j,
            0.18 * Math.cos(phase),
            (j - 1) * 0.91 + 0.19 * Math.sin(phase),
          );
      }
    }
    if (i === 2 || i === 6) continue;
    const z = front - 3.7 + Math.sin(2.3 * i) * 1.18;
    const size = 2.31 + 0.82 * Math.sin(i * 1.82);
    const depth = 3.12 + 1.21 * Math.cos(i * 1.81);
    c.add(
      stone,
      x + 3.6,
      terrainHeight(x + 3.6, z),
      z,
      2.19,
      size,
      depth,
      i % 2 ? "#929087" : "#a9a79d",
      0,
      0.21 * Math.sin(i),
      0.36 * Math.cos(i),
    );
    c.solid(x + 3.6, z, 3.68, depth * 1.6, size);
  }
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
