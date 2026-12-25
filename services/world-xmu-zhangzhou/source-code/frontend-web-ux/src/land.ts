import { rowsTag, readTerrainRows } from "./terrain-rows";
import { diningLevel } from "./south-refectory";
import { plaza } from "./library-approach";
export { plaza };
import { courtLevel } from "./teaching-courts";
import { isletLevel } from "./islet";
import { stageLevel, audienceGrade, seatingGrass, audienceLevel, audienceFrame } from "./theatre";
import { terraceLevel, towers } from "./foothill-sites";
import { entranceLevel } from "./residential-sites";
import { cuiDeck } from "./cui";
import { hillTrail, shoulder, rangeFloor, fairway } from "./hills";
import { standLevel } from "./sports-sites";
import { crossingLevel } from "./crossings";
import { readRuns } from "./runs";
import { pool, poolDeck, toLocal, wings, type Point } from "./survey";
export const width = 4096,
  height = 2048,
  resolution = 0.75,
  xMin = -1536,
  zMin = -1152;
export const enum Surface {
  Outside,
  Grass,
  Plaza,
  Asphalt,
  Water,
  Track,
  Pitch,
  Path,
  Court,
  Tennis,
  Swimming,
  Sand,
  Forest,
  Kerb,
}

export function decode(data: ArrayBuffer, bits = 4, limit: number = Surface.Kerb) {
  if (
    bits === 4 &&
    limit === Surface.Kerb &&
    data.byteLength >= 4 &&
    new DataView(data).getUint32(0, true) === rowsTag
  )
    return readTerrainRows(data, width, height);
  return readRuns(data, width * height, bits, limit);
}
export const sq = (v: number) => v * v;
export function smooth(t: number) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}
function ridge(x: number, z: number, cx: number, cz: number, rx: number, rz: number) {
  const t = 1 - sq((x - cx) / rx) - sq((z - cz) / rz);
  return t <= 0 ? 0 : t * t;
}
// Soft shoulders only in wooded uplands. Building pads and public routes
// remain level where no reliable cross-section was available.
export function hill(x: number, z: number) {
  const rise =
    114 * ridge(x, z, -665, -535, 437, 372) +
    81 * ridge(x, z, -397, -797, 341, 365) +
    61 * ridge(x, z, -436, -55, 147, 115) +
    143 * ridge(x, z, 250, -856, 480, 285) +
    // P 10–34. The contour lines close on an independent wooded
    // spur within the S bend; this is not a surveyed elevation.
    52 * ridge(x, z, 264, -486, 184, 192) +
    13 * ridge(x, z, 333, -443, 115, 129) +
    33 * ridge(x, z, 221, -640, 198, 172) +
    105 * ridge(x, z, 775, -927, 672, 324) +
    121 * ridge(x, z, -1049, -536, 336, 295) +
    98 * ridge(x, z, 1227, -608, 328, 310) +
    83 * ridge(x, z, 1285, -299, 216, 375);
  if (rise === 0) return 0;
  return (
    rise *
    (0.92 +
      0.066 * Math.sin(x * 0.042 + z * 0.02) +
      0.04 * Math.sin(z * 0.055 - x * 0.031) +
      0.02 * Math.cos(x * 0.136 + z * 0.091))
  );
}
export function inside(
  x: number,
  z: number,
  p: { x: number; z: number; w: number; d: number },
  margin = 0,
) {
  return Math.abs(x - p.x) < p.w / 2 + margin && Math.abs(z - p.z) < p.d / 2 + margin;
}
// Use the same diagonals as PlaneGeometry on both quality tiers.
export const across = 512,
  down = 256;
const unit = (width * resolution) / across;
const stride = across + 1;
// The amphitheatre uses a 1.5 m lattice. All inset borders follow
// the original 6 m edges, including the diagonal at every corner.
// Raster cells and the outside terrain keep their original alignment.
const parts = 4;
export const bank = {
  x: -264,
  z: -600,
  step: unit / parts,
  columns: 48,
  rows: 52,
};
// J23-28. A 6 m cell covers the fork, the grass slope and the
// edge of the avenue. Subdivide this small strip to the survey resolution.
export const forkBank = { x: 552, z: -390, step: resolution, columns: 48, rows: 32 };
const row = bank.columns + 1;
const rampWidth = forkBank.columns + 1;
function interpolate(values: Float32Array, u: number, v: number, n: number) {
  const i = Math.floor(u),
    j = Math.floor(v),
    k = i + j * n;
  const dx = u - i,
    dz = v - j;
  return dx + dz <= 1
    ? values[k]! * (1 - dx - dz) + values[k + 1]! * dx + values[k + n]! * dz
    : values[k + n + 1]! * (dx + dz - 1) + values[k + 1]! * (1 - dz) + values[k + n]! * (1 - dx);
}
export class Land {
  readonly terrace = new Float32Array(row * (bank.rows + 1));
  readonly lawn = new Float32Array(rampWidth * (forkBank.rows + 1));
  private readonly theatre = wings.find((p) => p.id === "music")!;
  readonly heights = new Float32Array((down + 1) * stride);
  constructor(public readonly data: Uint8Array) {
    if (data.length !== width * height) throw Error("Unexpected campus dimensions");
    const values = this.heights;
    const roadGrade = new Uint8Array(values.length);
    // Pin travel surfaces and all four corners of every water cell to grade.
    // A small wooded road cannot be hidden by interpolating over its centre.
    for (let j = 0; j <= down; j++)
      for (let i = 0; i <= across; i++) {
        const x = xMin + i * unit,
          z = zMin + j * unit;
        values[j * stride + i] = hill(x, z);
      }
    for (let j = 0; j < height; j++)
      for (let i = 0; i < width; i++) {
        const kind = data[j * width + i]!;
        if (
          kind !== Surface.Plaza &&
          kind !== Surface.Water &&
          kind !== Surface.Swimming &&
          kind !== Surface.Asphalt &&
          kind !== Surface.Path
        )
          continue;
        // The two upper branches are paths laid directly on the mountain.
        if (
          kind === Surface.Path &&
          xMin + i * resolution >= -580 &&
          xMin + i * resolution <= -296 &&
          zMin + j * resolution >= -159 &&
          zMin + j * resolution <= -31
        )
          continue;
        const p = (j >> 3) * stride + (i >> 3);
        values[p] = values[p + 1] = values[p + stride] = values[p + stride + 1] = 0;
        if (kind === Surface.Asphalt)
          roadGrade[p] = roadGrade[p + 1] = roadGrade[p + stride] = roadGrade[p + stride + 1] = 1;
      }
    for (const w of [...wings, ...towers]) {
      const reach = Math.hypot(w.w, w.d) * 0.5 + 12;
      for (let j = Math.floor((w.z - zMin - reach) / unit); j <= (w.z - zMin + reach) / unit; j++) {
        for (
          let i = Math.floor((w.x - xMin - reach) / unit);
          i <= (w.x - xMin + reach) / unit;
          i++
        ) {
          const loc = toLocal(w, { x: xMin + i * unit, z: zMin + j * unit });
          if (Math.abs(loc.x) < w.w / 2 + 11 && Math.abs(loc.z) < w.d / 2 + 11)
            values[j * stride + i] = 0;
        }
      }
    }
    // F43, J23-22 and J23-28 show turf sloping away from flat building
    // pads. Keep paths, water and the area below each wall level. Heights
    // here describe the shape only, not a measured elevation.
    // A vertex affects six triangles, including the neighbours along
    // (1, -1). Project their full reach onto each wall's local axes so
    // a rise outside a rotated footprint cannot lift its foundation.
    const pads = wings.map((wing) => {
      const c = Math.cos(wing.yaw),
        s = Math.sin(wing.yaw);
      const side = Math.max(Math.abs(c), Math.abs(s));
      return {
        wing,
        rx: wing.w * 0.5 + 0.75 + unit * Math.max(side, Math.abs(c + s)),
        rz: wing.d * 0.5 + 1.36 + unit * Math.max(side, Math.abs(c - s)),
      };
    });
    for (const [cx, cz, rx, rz, rise] of [
      [896, -462, 18, 34, 3.74],
      [904, -449, 16, 23, 2.1],
      [925, -416, 28, 18, 2.88],
      [555, -426, 21, 21, 2.03],
      [521, -414, 25, 17, 2.31],
      [567, -384, 22, 19, 2.14],
      [574, -356, 40, 17, 2.35],
      [541, -351, 39, 17, 1.95],
      [-703, -85, 13, 54, 3.26],
      [-674, -123, 14, 34, 2.61],
      [-647, -73, 28, 26, 2.46],
      [-605, -63, 15, 24, 2.14],
      // P 35–39 and J23-10. Wooded foot of Guihua Hill, then lower
      // grass shoulders in the gaps between the courts. Do not add
      // these estimates to the flat building pads or either street.
      [-701, -119, 36, 54, 5.0],
      [-660, -165, 41, 32, 4.3],
      [-625, -98, 34, 33, 3.85],
      [-652, -65, 22, 33, 3.84],
      [-581, -42, 33, 24, 3.49],
      [-568, -139, 74, 58, 10.3],
      [-513, -91, 49, 41, 7.1],
      [-487, -27, 24, 19, 2.97],
      [-432, 52, 28, 14, 2.55],
      [-412, 21, 20, 42, 3.29],
      [-391, 46, 28, 29, 3.61],
    ] as const) {
      const near = pads.filter(
        (p) =>
          Math.hypot(p.wing.x - cx, p.wing.z - cz) <= Math.max(rx, rz) + Math.hypot(p.rx, p.rz),
      );
      for (let i = Math.floor((cx - rx - xMin) / unit); i <= (cx + rx - xMin) / unit; i++)
        for (let j = Math.floor((cz - rz - zMin) / unit); j <= (cz + rz - zMin) / unit; j++) {
          const x = xMin + unit * i,
            z = zMin + unit * j;
          const code = this.at(x, z);
          if (code !== Surface.Grass && code !== Surface.Forest) continue;
          if (
            near.some((p) => {
              const q = toLocal(p.wing, { x, z });
              return Math.abs(q.x) <= p.rx && Math.abs(q.z) <= p.rz;
            })
          )
            continue;
          const k = j * stride + i;
          // A diagonal can cross a road even if the vertex and
          // each of its immediate samples are on the verge. Keep the
          // four supports of any road cell flat under the new rises.
          if (roadGrade[k]) continue;
          let inset = 1;
          for (const u of [-3, 0, 3])
            for (const v of [-3, 0, 3]) {
              const other = this.at(x + u, z + v);
              if (other === Surface.Water || other === Surface.Asphalt) inset = 0;
              if (other === Surface.Plaza || other === Surface.Path) inset = Math.min(inset, 0.41);
            }
          values[k] = Math.max(values[k]!, rise * inset * ridge(x, z, cx, cz, rx, rz));
        }
    }
    // Limit grades at the edge of each cut before smoothing free vertices.
    for (const sign of [1, -1]) {
      for (let i = sign === 1 ? 0 : values.length - 1; i >= 0 && i < values.length; i += sign) {
        if (values[i] === 0) continue;
        const side = i % stride,
          count = Math.floor(i / stride);
        if (side > 0 && side < across)
          values[i] = Math.min(values[i]!, values[i - sign]! + unit * 0.72);
        if (count > 0 && count < down)
          values[i] = Math.min(values[i]!, values[i - sign * stride]! + unit * 0.72);
      }
    }
    const copy = values.slice();
    for (let j = 1; j < down; j++)
      for (let i = 1; i < across; i++) {
        const k = j * stride + i;
        if (copy[k]! > 0)
          values[k] =
            0.5 * copy[k]! +
            0.125 * (copy[k - 1]! + copy[k + 1]! + copy[k - stride]! + copy[k + stride]!);
      }
    // Grade the grassy seating fan, leaving the flat shore walk at the toe.
    const theatre = audienceFrame(this.theatre);
    for (let j = 0; j <= down; j++)
      for (let i = 0; i <= across; i++) {
        const x = xMin + i * unit,
          z = zMin + j * unit;
        const k = j * stride + i;
        if (x < 75 && z < -540) values[k] = fairway(x, z, values[k]!);
        if (x < -240 && z > -175 && z < -26) values[k] = shoulder(x, z, values[k]!);
        if (Math.abs(x - theatre.x) > 137 || Math.abs(z - theatre.z) > 137) continue;
        const p = toLocal(theatre, { x, z });
        const r = Math.hypot(p.x, p.z);
        if (p.z > -7 || r >= 137) continue;
        const ramp =
          7.2 *
          smooth((-p.z - 33) / 25) *
          smooth((110 - r) / 46) *
          smooth((62 - Math.abs(p.x)) / 32);
        // Never lift a corner of the inlet, including the half-cells
        // shared by a dry path and the water below it.
        const graded = audienceGrade(p.x, -p.z, Math.max(values[k]!, ramp));
        if (graded > 0 && r < 75 && -p.z < 30) {
          let wet = false;
          for (let u = -8; u < 8 && !wet; u++)
            for (let v = -8; v < 8; v++)
              if (data[(j * 8 + v) * width + i * 8 + u] === Surface.Water) {
                wet = true;
                break;
              }
          values[k] = wet ? 0 : graded;
        } else values[k] = graded;
      }
    for (let j = 0; j <= bank.rows; j++)
      for (let i = 0; i <= bank.columns; i++) {
        const x = bank.x + i * bank.step,
          z = bank.z + j * bank.step;
        const coarse = interpolate(values, (x - xMin) / unit, (z - zMin) / unit, stride);
        const point = toLocal(theatre, { x, z }),
          r = Math.hypot(point.x, point.z);
        // Banks taper back to the original mesh before the boundary seam.
        const mix =
          smooth(Math.min(i, j, bank.columns - i, bank.rows - j) / 3) *
          smooth((1.25 - Math.abs(Math.atan2(point.x, -point.z))) / 0.15) *
          smooth((62 - r) / 5);
        const soil = seatingGrass(r);
        let y = coarse + mix * (soil - coarse);
        // Pin all triangles that meet the water to lake level.
        if (mix > 0 && y > 0.00001) {
          for (let di = -2; di < 2 && y > 0; di++)
            for (let dj = -2; dj < 2; dj++)
              if (this.at(x + di * resolution, z + dj * resolution) === Surface.Water) {
                y = 0;
                break;
              }
        }
        // The inner arc meets the stage plinth. Keep the plinth flat
        // all the way across the local stair mesh, including the 1.5 m
        // triangles that straddle its two front corners.
        if (r < 26) {
          const at = toLocal(this.theatre, { x, z });
          if (
            Math.abs(at.x) <= this.theatre.w / 2 + 2.02 &&
            Math.abs(at.z) <= this.theatre.d / 2 + 2.02
          )
            y = 0;
        }
        this.terrace[i + j * row] = y;
      }
    // Starting from the level perimeter, bound each edge of the
    // estimated bank. Pin all four corners of paving, pavement and
    // tree wells. This keeps the short ramp out of both walkways.
    const { x: west, z: north, columns, rows, step } = forkBank;
    const h = this.lawn;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= columns; i++) {
        const x = west + i * step,
          z = north + j * step;
        const k = i + j * rampWidth;
        const base = interpolate(values, (x - xMin) / unit, (z - zMin) / unit, stride);
        h[k] = base;
        if (
          i === 0 ||
          j === 0 ||
          i === columns ||
          j === rows ||
          x < 559 ||
          x > 580.5 ||
          z < -380.25 ||
          z > -369.75
        )
          continue;
        if (
          this.at(x, z) !== Surface.Grass ||
          this.at(x - step, z) !== Surface.Grass ||
          this.at(x, z - step) !== Surface.Grass ||
          this.at(x - step, z - step) !== Surface.Grass
        )
          continue;
        const t = z + 374.4 + (x - 570) * 0.421;
        if (Math.abs(t) > 3.16) continue;
        h[k] = Math.max(base, 1.51 * smooth((3.16 - Math.abs(t)) / 2.75));
      }
    for (const direction of [1, -1]) {
      for (let i = direction === 1 ? 0 : h.length - 1; i >= 0 && i < h.length; i += direction) {
        const x = i % rampWidth;
        if (!x || x === columns || i < rampWidth || i >= h.length - rampWidth) continue;
        h[i] = Math.min(
          h[i]!,
          Math.min(h[i - direction]!, h[i - direction * rampWidth]!) + step * 0.48,
        );
      }
    }
  }
  deck(x: number, z: number) {
    return crossingLevel(x, z) ?? cuiDeck(x, z) ?? isletLevel(x, z);
  }
  ground(x: number, z: number) {
    return this.deck(x, z) ?? this.terrainHeight(x, z);
  }
  terrainHeight(x: number, z: number) {
    if (
      x >= bank.x &&
      x < bank.x + bank.step * bank.columns &&
      z >= bank.z &&
      z < bank.z + bank.step * bank.rows
    )
      return interpolate(this.terrace, (x - bank.x) / bank.step, (z - bank.z) / bank.step, row);
    if (
      x >= forkBank.x &&
      x < forkBank.x + forkBank.step * forkBank.columns &&
      z >= forkBank.z &&
      z < forkBank.z + forkBank.step * forkBank.rows
    )
      return interpolate(
        this.lawn,
        (x - forkBank.x) / forkBank.step,
        (z - forkBank.z) / forkBank.step,
        rampWidth,
      );
    const u = (x - xMin) / unit,
      v = (z - zMin) / unit;
    if (u < 0 || u >= across || v < 0 || v >= down) return 0;
    return interpolate(this.heights, u, v, stride);
  }
  at(x: number, z: number): Surface {
    const ix = Math.floor((x - xMin) / resolution),
      iz = Math.floor((z - zMin) / resolution);
    return ix < 0 || ix >= width || iz < 0 || iz >= height
      ? Surface.Outside
      : this.data[iz * width + ix]!;
  }
  water(x: number, z: number) {
    const code = this.at(x, z);
    return (
      (code === Surface.Water &&
        this.deck(x, z) === undefined &&
        stageLevel(x, z, this.theatre) === undefined) ||
      code === Surface.Swimming ||
      (inside(x, z, pool, 0.56) && !inside(x, z, poolDeck))
    );
  }
  contains(p: Point) {
    return this.at(p.x, p.z) !== Surface.Outside;
  }
  elevation(x: number, z: number) {
    if (inside(x, z, poolDeck)) return 0.64;
    if (Math.abs(x) > 7.22 && Math.abs(x) < 26 && z > 143.77 && z < 156.21) return 0.168;
    const terrace =
      stageLevel(x, z, this.theatre) ??
      diningLevel(x, z) ??
      courtLevel(x, z) ??
      audienceLevel(x, z, this.theatre) ??
      terraceLevel(x, z) ??
      hillTrail(x, z) ??
      rangeFloor(x, z) ??
      entranceLevel(x, z);
    return terrace ?? (plaza(x, z) || standLevel(x, z) || this.ground(x, z));
  }
}

// Flat courts contain thousands of coplanar grid cells. Keep their perimeter
// vertices to meet neighbouring tiles without T-junctions. A fan is equivalent
// on a flat surface. Sloped cells retain the exact walking diagonals.
export function terrainIndices(heights: Float32Array, detail = false) {
  function inset(region: typeof bank, offset: number) {
    const parts = unit / region.step,
      row = region.columns + 1;
    const west = (region.x - xMin) / unit,
      north = (region.z - zMin) / unit;
    const east = west + region.columns / parts,
      south = north + region.rows / parts;
    // Map fine corners on the perimeter back to their coarse neighbours
    // so normals, ray hits and the height field agree at the join.
    function fine(x: number, z: number) {
      if (
        (!x || !z || x === region.columns || z === region.rows) &&
        x % parts === 0 &&
        z % parts === 0
      )
        return at(west + x / parts, north + z / parts);
      return offset + x + row * z;
    }
    function join(vertex: number, x: number, z: number, dx: number, dz: number) {
      for (let t = 0; t < parts; t++) {
        indices.push(vertex, fine(x, z), fine(x + dx, z + dz));
        x += dx;
        z += dz;
      }
    }
    return { west, north, east, south, parts, region, fine, join };
  }
  const detailed = detail
    ? [inset(bank, heights.length), inset(forkBank, heights.length + row * (bank.rows + 1))]
    : [];
  const indices: number[] = [];
  const at = (x: number, z: number) => x + z * stride;
  function tile(x: number, z: number, size: number) {
    const near = detailed.find(
      ({ west, east, north, south }) =>
        x <= east && x + size >= west && z <= south && z + size >= north,
    );
    let planar = !near;
    for (let j = z; planar && j <= z + size; j++) {
      for (let i = x; i <= x + size; i++)
        if (heights[at(i, j)] !== 0) {
          planar = false;
          break;
        }
    }
    if (planar) {
      const c = at(x + size / 2, z + size / 2);
      for (let j = 0; j < size; j++) {
        const lo = at(x + j, z),
          hi = at(x + j, z + size);
        const left = at(x, z + j),
          right = at(x + size, z + j);
        indices.push(
          c,
          lo + 1,
          lo,
          c,
          hi,
          hi + 1,
          c,
          left,
          left + stride,
          c,
          right + stride,
          right,
        );
      }
    } else if (size > 4) {
      const d = size / 2;
      tile(x, z, d);
      tile(x + d, z, d);
      tile(x, z + d, d);
      tile(x + d, z + d, d);
    } else {
      for (let j = 0; j < size; j++)
        for (let i = 0; i < size; i++) {
          const a = at(x + i, z + j),
            b = a + stride;
          if (!near) {
            indices.push(a, b, a + 1, b, b + 1, a + 1);
            continue;
          }
          const { west, north, east, south, parts, fine, join, region } = near;
          const u = x + i,
            v = z + j;
          const col = u >= west && u < east,
            line = v >= north && v < south;
          const l = (u - west) * parts,
            t = (v - north) * parts;
          if (col && line) {
            for (let q = t; q < t + parts; q++)
              for (let h = l; h < l + parts; h++) {
                const nw = fine(h, q),
                  sw = fine(h, q + 1),
                  ne = fine(h + 1, q);
                indices.push(nw, sw, ne, sw, fine(h + 1, q + 1), ne);
              }
            continue;
          }
          // Split only the triangle that shares an edge with the inset.
          if (col && v === south) join(b, l + parts, region.rows, -1, 0);
          else if (line && u === east) join(a + 1, region.columns, t, 0, 1);
          else indices.push(a, b, a + 1);
          if (col && v === north - 1) join(a + 1, l, 0, 1, 0);
          else if (line && u === west - 1) join(b, 0, t + parts, 0, -1);
          else indices.push(b, b + 1, a + 1);
        }
    }
  }
  for (let j = 0; j < down; j += 16) for (let i = 0; i < across; i += 16) tile(i, j, 16);
  return indices;
}
