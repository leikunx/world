import * as T from "three";
import { furongHouses, gardenRail, palmAxis } from "./furong-plan";
import { furongFourFence } from "./furong-joinery";
import { type Campus, disk, post, round } from "./campus";
import { canopy } from "./plants";
import { branch, hedge, palm, shadeTree } from "./postcard-garden";
import { GradedPaving } from "./graded-paving";
import { Paving } from "./postcard-paving";
import { terrainHeight } from "./relief";

const iron = "#323136";
const gilt = "#d0a451";
const shade = new T.SphereGeometry(1, 16, 9);
const tyre = new T.TorusGeometry(0.33, 0.032, 5, 16);

function lantern(c: Campus, x: number, z: number) {
  c.box(x, 3.94, z - 0.47, 0.058, 0.076, 1.31, iron);
  c.add(post, x, 3.8, z, 0.018, 0.29, 0.018, iron);
  c.add(shade, x, 3.25, z, 0.62, 0.467, 0.62, "#e2181f");
  for (const y of [2.83, 3.67]) c.add(post, x, y, z, 0.28, 0.092, 0.28, gilt);
  c.add(post, x, 2.55, z, 0.102, 0.45, 0.102, "#c42c21");
  if (!c.high) return;
  // Silk ribs run between the two gilded collars.
  for (let j = 0; j < 10; j++) {
    const a = (Math.PI * j) / 5;
    c.add(
      shade,
      x + 0.42 * Math.sin(a),
      3.25,
      z + 0.42 * Math.cos(a),
      0.139,
      0.408,
      0.224,
      j % 2 ? "#ef302b" : "#d72024",
      a,
    );
  }
  for (let j = -2; j <= 2; j++)
    c.add(post, x + j * 0.056, 2.46, z, 0.021, 0.34 + 0.12 * Math.cos(j), 0.021, "#ed4824");
}

// The masonry and grille are shared with Blender. Seasonal lanterns and
// the planted forecourt are separate from the walkable stair treads.
function entrance(c: Campus, hall: number, f: number) {
  if (hall !== 3) for (const s of [-1, 1]) lantern(c, s * 2.86, f + 1.39);
  if (hall === 4) {
    c.support(0, 0.023, f + 0.16, 4.09, 0.21, 2.691, "#9f9487", 0, disk);
    c.support(0, 0.161, f + 0.16, 3.85, 0.136, 2.33, "#c8c0b4", 0, disk);
    c.add(disk, 0, 0.235, f + 0.16, 3.61, 0.018, 2.15, "#ba7862");
  } else {
    for (let j = 0; j < 3; j++) {
      c.support(0, 0.052 + j * 0.099, f + 1.11 - j * 0.312, 5.21 - j * 0.25, 0.11, 0.78, "#cbbeab");
    }
  }
}

function cypress(c: Campus, x: number, z: number, h: number) {
  c.add(post, x, h * 0.39, z, 0.122, h * 0.78, 0.122, "#493f31");
  for (let k = 0; k < 3; k++) {
    const r = 2.36 - k * 0.54;
    for (let j = 0; j < 3; j++) {
      c.add(
        canopy,
        x,
        h * (0.39 + 0.18 * k),
        z,
        r,
        h * (0.62 - 0.055 * k),
        1,
        j % 2 ? "#396343" : "#315638",
        j * 1.05 + x * 0.63,
        0.046 * Math.sin(x * 3 + j),
      );
    }
  }
}

// Charcoal iron fence with a planted strip in front of each open arcade.
function arcadeGarden(c: Campus, hall: number, s: number, length: number, f: number) {
  const { entry, exit, z, spans } = gardenRail(hall, length * 2 + 33, f);
  for (const [lo, hi] of spans) {
    const width = hi - lo;
    const x = (s * (lo + hi)) / 2;
    c.solid(x, z, width, 0.098, 1.27);
    c.support(x, 0.102, z, width, 0.26, 0.21, "#897e70");
    for (const y of [0.32, 1.12]) c.box(x, y, z, width, 0.055, 0.055, iron);
    if (hall === 4) furongFourFence(c, s, lo, hi, z, c.high);
    else {
      const n = Math.ceil(width / (c.high ? 0.218 : 0.42));
      for (let i = 0; i <= n; i++) {
        const u = s * (lo + (i * width) / n),
          w = i % 10 ? 0.031 : 0.072;
        c.box(u, 0.677, z, w, 1.24, w, iron);
        if (c.high && i % 3 === 0) c.add(round, u, 1.33, z, 0.04, 0.082, 0.04, gilt);
      }
    }
    hedge(
      c,
      s * (lo + 0.66),
      z + 0.13,
      s * (width - 1.32),
      0,
      hall === 1 ? 0.64 : 0.52,
      hall === 3 ? "#94ae47" : "#62823c",
    );
  }
  if (hall === 1)
    for (let i = 0; i < 8; i++) {
      const u = 8.26 + 4.93 * i;
      if (Math.min(Math.abs(u - entry), Math.abs(u - exit)) > 2)
        cypress(c, s * u, z - 0.32, 4.76 + 0.8 * Math.sin(i * 8 + s));
    }
  const count = Math.round(length / 3.83),
    pitch = length / count;
  for (let i = 0; i < count; i++) {
    const bx = s * (5.5 + (i + 0.5) * pitch);
    if (hall !== 1 && hall !== 2) continue;
    if ((i + hall + s) % 3 !== 0) continue;
    const y = i % 2 ? 7.45 : 11.12;
    const ink = ["#dde1df", "#698197", "#3b4c58", "#a1adbc", "#f2e6d2"];
    c.box(bx, y, f - 0.46, pitch - 0.52, 0.026, 0.024, iron);
    for (let j = -2; j <= 2; j++) {
      const u = bx + j * 0.47;
      const color = ink[(j + 2 + i) % ink.length]!;
      c.box(
        u,
        y - 0.35,
        f - 0.47,
        0.33,
        0.62 + 0.16 * Math.cos(u),
        0.044,
        color,
        0,
        0.047 * Math.sin(u),
      );
      if (c.high && j % 2) c.box(u, y - 0.184, f - 0.47, 0.474, 0.186, 0.051, color);
    }
  }
}

function bicycles(c: Campus, s: number, f: number) {
  const n = c.high ? 6 : 4;
  const z = f + 3.73;
  c.solid(s * 5.94, z, 4.68, 1.82, 1.05);
  for (let i = 0; i < n; i++) {
    const x = s * (4.05 + (3.78 * i) / (n - 1)),
      v = z + 0.24 * Math.sin(3.54 * i + s);
    const color = ["#57728c", "#afafac", "#395b62", "#373d4b"][i % 4]!;
    for (const d of [-1, 1]) {
      c.add(tyre, x, 0.364, v + d * 0.53, 1, 1, 1, "#262630", Math.PI / 2);
      branch(c, x, 0.365, v + d * 0.53, 0, 0.47, -d * 0.229, 0.03, color);
      branch(c, x, 0.365, v + d * 0.53, 0, 0.023, -d * 0.53, 0.025, color);
      if (c.high)
        for (let j = 0; j < 4; j++) {
          c.box(x, 0.366, v + d * 0.53, 0.01, 0.63, 0.011, "#a5a9a4", 0, 0, (j * Math.PI) / 4);
        }
    }
    branch(c, x, 0.385, v, 0, 0.439, 0.301, 0.034, color);
    c.box(x, 0.788, v, 0.054, 0.046, 0.65, color);
    c.box(x, 0.881, v - 0.321, 0.172, 0.071, 0.256, "#35312f");
    c.add(post, x, 0.926, v + 0.31, 0.024, 0.243, 0.024, "#878d8b");
    c.box(x, 1.042, v + 0.32, 0.538, 0.046, 0.051, "#adb0ab");
  }
}

// The street-facing lamps and bicycle stands are on different lines.
// No permanent obstacles are inferred from the temporary traffic cones.
function forecourtLights(c: Campus) {
  for (const x of [-13.23, -1.39, 11.7]) {
    const z = 19.8;
    c.solid(x, z, 0.29, 0.29, 5.3);
    c.add(post, x, 2.735, z, 0.084, 5.47, 0.084, "#34332e");
    c.add(post, x, 0.42, z, 0.152, 0.91, 0.152, "#403f3d");
    for (const s of [-1, 1]) {
      branch(c, x, 4.99, z, s * 0.439, 0.331, 0, 0.045, iron);
      c.add(round, x + s * 0.441, 5.347, z, 0.186, 0.069, 0.173, iron);
      c.add(round, x + s * 0.441, 5.279, z, 0.162, 0.047, 0.167, "#eee3c5");
    }
  }
}

function courtyard(c: Campus, hall: number, f: number) {
  const p = new Paving();
  // The first two entrances touch the lane. The garden-side entrances
  // instead have a continuous paved path between the two rows of trees.
  const street = hall <= 2;
  const half = street ? (hall === 1 ? 58.8 : 63.7) : hall === 3 ? 50.6 : 39;
  const step = c.high ? 0.91 : 1.76;
  const across = street ? 1.1 : 4.91;
  const uCount = Math.ceil((half * 2) / step),
    vCount = Math.ceil(across / step);
  const lane = (x: number) => (hall === 1 ? 12.66 + 0.00939 * x : 12.706 - 0.01838 * x);
  const start = (x: number) => (street ? lane(x) - 5.4 : f + 0.16);
  const colors = ["#aea79c", "#c5baaa", "#b9afa3", "#b4ab9a", "#c2bbae"];
  for (let i = 0; i < uCount; i++) {
    const u = -half + (2 * half * i) / uCount,
      v = u + (2 * half) / uCount - 0.017;
    for (let j = 0; j < vCount; j++) {
      const a = (across * j) / vCount,
        b = a + across / vCount - 0.017;
      const color =
        colors[Math.floor(241 * Math.abs(Math.sin(2.4 * i + j * 7.51))) % colors.length]!;
      for (const edge of street ? [0, 9.7] : [0])
        p.quad(
          [u, 0.047, start(u) + a + edge],
          [u, 0.047, start(u) + b + edge],
          [v, 0.047, start(v) + b + edge],
          [v, 0.047, start(v) + a + edge],
          color,
        );
    }
  }
  if (hall === 2) {
    // Way 167145465. The line is on the building side of the lane in
    // the corner photograph, and along the opposite kerb in view 03.
    // Keep the grey carriageway distinct from the tiled walks. Slice
    // paint and pavement against the same survey triangles on the bend.
    const streetSurface = new GradedPaving(c);
    function strip(left: number, right: number, h: number, shade: string) {
      const at = (x: number, v: number): [number, number] => {
        const t = c.project(x, lane(x) + v);
        return [t.x, t.z];
      };
      streetSurface.quad(
        [at(-half, left), at(-half, right), at(half, right), at(half, left)],
        h,
        0.014,
        shade,
      );
    }
    strip(-4.34, 4.34, 0.032, "#8c8e89");
    for (const side of [-1, 1]) {
      const v = side * 4.12;
      strip(v - 0.083, v + 0.083, 0.046, "#ffce3e");
    }
    streetSurface.finish();
    // Flagstones return along the stone end wall to the side steps.
    for (let k = 0; k < 4; k++)
      for (let n = -7; n < 9; n++)
        p.slab(-half - k - 1, -half - k - 0.015, n, n + 0.982, 0.059, colors[(n + 10 + k) % 5]!);
  } else if (hall === 3) {
    // Stone treads separated by grass in the 2007 garden photograph.
    for (let j = 0; j < 32; j++) {
      const v = f + 5.06 + j * 0.64;
      p.slab(-0.98, 0.98, v, v + 0.506, 0.043, "#dedbc6");
      for (const u of [-1.32, 1.06]) p.slab(u, u + 0.26, v, v + 0.634, 0.036, "#b8ac98");
    }
  } else if (hall === 4) {
    for (let j = 0; j < 23; j++) {
      const a = f + 5.02 + (j * (35.1 - f - 5.02)) / 23,
        b = a + (35.1 - f - 5.02) / 23 - 0.018;
      const span = Math.min(29, 9 + j * 2);
      for (let i = -span; i < span; i++)
        p.slab(i * 0.913, (i + 1) * 0.913 - 0.018, a, b, 0.046, colors[(i + 30 + j) % 5]!);
    }
    forecourtLights(c);
  }
  p.finish(c);
  for (const s of [-1, 1]) {
    if (hall === 1) {
      for (let i = 0; i < 5; i++) shadeTree(c, s * (7 + i * 7.82), 19.86, 1.47);
      // Last straight of OSM 300460812, from the fork to the frontage.
      for (let i = 0; i < 9; i++) {
        const z = 20.92 + i * 4.14;
        palm(c, palmAxis(z) + s * 2.55, z, 12.8 + Math.sin(i * 5.2 + s) * 0.48);
      }
    } else if (hall === 2) {
      // Fill the gaps in the 14 m survey row, keeping the crowns high
      // and the two existing tree lines clear of one another.
      for (const x of s < 0 ? [-50.4, -36.4, -22.4, -8.4] : [5.6, 19.6, 33.6, 41.5, 56.2]) {
        const z = lane(x) + 6.84;
        const at = c.project(x, z);
        if (c.game.solid(at.x, at.z, 1.18)) continue;
        c.solid(x, z, 0.27, 0.27, 5.9);
        c.add(post, x, 2.648, z, 0.128, 5.41, 0.128, "#655443");
        c.add(post, x, 0.54, z, 0.134, 1.19, 0.134, "#d8d2b9");
        for (let j = 0; j < 4; j++) {
          const a = j * 1.57 + x * 0.42;
          const u = 1.19 * Math.sin(a),
            v = 0.76 * Math.cos(a);
          branch(c, x, 3.08, z, u, 2.44, v, 0.066, "#57483a");
          for (let k = 0; k < 2; k++)
            c.add(
              canopy,
              x + u,
              5.949 + 0.61 * (j % 2),
              z + v,
              3.154,
              2.28,
              1,
              k ? "#78934d" : "#5c793f",
              a + k * 1.49,
              0.184,
            );
        }
      }
    } else if (hall === 3) {
      for (let i = 0; i < 4; i++) {
        const x = s * (5.88 + 7.62 * i);
        palm(c, x, 13.95, 11.03 + 1.94 * Math.sin(i * 7 + s));
        palm(c, x + 3.34 * s, 13.84, 11.79 + 1.04 * Math.sin(i * 3 + s));
        if (i > 0) shadeTree(c, x + 1.91 * s, 16.18, 1.31);
      }
      hedge(c, s * 3.12, 13.79, s * 34, 0.31, 0.87, "#a3ab3b");
      // The 2007 garden photograph shows clusters rising from low beds.
      for (const [i, z] of [16.26, 18.53, 20.91].entries()) {
        const x = s * (5.87 + Math.sin(2.13 * i + s));
        palm(c, x, z, 10.47 + 1.62 * Math.cos(i * 2.49 + s), false, 0.8);
        hedge(c, x - 0.91, z, 1.82, 0, 0.43, "#a6b845");
      }
    } else if (hall === 4) {
      bicycles(c, s, f);
      for (let i = 0; i < 4; i++) shadeTree(c, s * (8.73 + 7.34 * i), 14.33, i === 0 ? 1.13 : 1.61);
      hedge(c, s * 8.36, 13.73, s * 28.9, 0, 0.68, "#b0b74c");
    }
  }
}

export function furongResidences(c: Campus) {
  const base = c.base;
  for (const [i, [x, z, a, width, depth]] of furongHouses.entries()) {
    c.place(x, z, a);
    c.base = terrainHeight(x, z);
    const hall = i + 1;
    entrance(c, hall, depth / 2);
    if (hall === 3) {
      // The garden falls away from the western plinth. Expose the
      // foundation here instead of raising the footpath to the sill.
      const x = -width / 2;
      for (const v of [-4.69, 0, 4.69])
        c.support(x - 0.088, 0.105, v, 0.146, 0.84, 4.73, "#a28f78");
      for (let j = 0; j < 4; j++)
        c.support(x + 1.375 + j * 2.75, 0.13, depth / 2 + 0.302, 2.751, 0.75, 0.186, "#ae9e84");
    }
    for (const s of [-1, 1]) arcadeGarden(c, hall, s, (width - 33) / 2, depth / 2);
    c.base = undefined;
    courtyard(c, hall, depth / 2);
  }
  c.base = base;
  c.place();
}
