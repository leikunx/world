import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { sportsAxis, sportsLocal, sportsPoint } from "./sports-coordinates";
import { approachMix, approachGrade, descentStart } from "./track-approach";

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

function sportsEase(t: number) {
  const value = clamp01(t);
  return value * value * (3 - 2 * value);
}

type HeightAt = (x: number, z: number) => number;
export const sportsEdgeStep = 0.5;
const start = 92,
  end = 315,
  roadLimit = 0,
  terraceLimit = 11.2;
const vergeProfiles = new WeakMap<HeightAt, Float64Array>();

// The mapped ten-metre road tapers into the track-side verge near v=245.
const crestAt = (v: number) => 3.58 - 0.83 * clamp01((v - 92) / 153);

function vergeHeight(v: number, sample: HeightAt) {
  let profile = vergeProfiles.get(sample);
  if (!profile) {
    profile = new Float64Array((end - start) / sportsEdgeStep + 1);
    for (let i = 0; i < profile.length; i++) {
      const station = start + i * sportsEdgeStep;
      const crest = crestAt(station);
      let mean = 0;
      // A sparsely sampled shoulder aliases the diagonal survey triangles.
      // Average across two local fold periods while keeping the road grade.
      for (let j = -8; j <= 8; j++) {
        mean += (9 - Math.abs(j)) * sample(...sportsPoint(crest, station + j * 0.75));
      }
      profile[i] = mean / 81;
    }
    // The source grid is fixed for the visit. Render, paving and collision
    // can share the same short profile without resampling on every query.
    vergeProfiles.set(sample, profile);
  }
  const t = (v - start) / sportsEdgeStep;
  const i = Math.floor(t);
  return profile[i]! + (profile[i + 1]! - profile[i]!) * (t - i);
}

function sportsEdgeVertex(x: number, z: number, sample: HeightAt) {
  const [u, v] = sportsLocal(x, z);
  const mix = approachMix(u, v);
  const ground = sample(x, z);
  if (mix === 1) return approachGrade(u, v, ground);
  const base = vergeGrade(u, v, ground, sample);
  return mix ? base + (approachGrade(u, v, ground) - base) * mix : base;
}

function vergeGrade(u: number, v: number, base: number, sample: HeightAt) {
  if (u <= roadLimit || u >= terraceLimit || v <= start || v >= end) return base;
  // The existing route between the sports grounds and residence 15 uses
  // the verge between the basketball and track terraces. Preserve its grade.
  const crossing = 1 - sportsEase((v - 166) / 8) + sportsEase((v - 179) / 9);
  if (!crossing) return base;
  const gradeMix = sportsEase((v - start) / 12) * sportsEase((end - v) / 20) * crossing;
  const track = sportsEase((v - 172) / 27);
  const crest = crestAt(v);
  const toe = 8.1 + 0.6 * track;
  const inside = sample(...sportsPoint(-0.75, v));
  const outside = sample(...sportsPoint(-3.25, v));
  const camber = (inside - outside) / 2.5;
  const verge = vergeHeight(v, sample);
  const road = inside + (roadLimit + 0.75) * camber;
  const roadWidth = crest - roadLimit;
  const shoulder = verge - road - roadWidth * camber;
  if (u <= crest) {
    const distance = u - roadLimit;
    const t = distance / roadWidth;
    const target = road + distance * camber + shoulder * t * t;
    // Retain exact contact at the protected edge. Keep its small survey
    // deviations close to that edge instead of carrying them down the bank.
    const contact = sample(...sportsPoint(roadLimit, v)) - road;
    const match = contact * (1 - sportsEase(distance / 0.8));
    return base + (target + match - base) * gradeMix;
  }
  const terrace = sample(...sportsPoint(12, v));
  const width = toe - crest;
  const t = clamp01((u - crest) / width);
  const crestGrade = camber + (2 * shoulder) / roadWidth;
  const target = verge + (terrace - verge) * sportsEase(t) + crestGrade * width * t * (1 - t) ** 2;
  const mix = 1 - sportsEase((u - toe) / (terraceLimit - toe));
  return base + (target - base) * gradeMix * mix;
}

// Refine complete coarse cells, so the unchanged perimeter has the same
// elevation and diagonal as the surrounding survey. Both the height query
// and paving use the same half-metre triangles as the rendered ground.
const [west, north] = [sportsPoint(roadLimit, start)[0], sportsPoint(terraceLimit, start)[1]];
const [east, south] = [sportsPoint(terraceLimit, 329)[0], sportsPoint(-26, 329)[1]];

const cos = Math.cos(sportsAxis),
  sin = Math.sin(sportsAxis);

export function nearSportsEdge(x: number, z: number, margin: number) {
  return x >= west - margin && x <= east + margin && z >= north - margin && z <= south + margin;
}

export function sportsEdgeCell(x: number, z: number, step: number) {
  if (x >= east || x + step <= west || z >= south || z + step <= north) return false;
  const [u, v] = sportsLocal(x, z);
  const left = u - step * sin,
    right = u + step * cos,
    far = v + step * (cos + sin);
  if (left < 10 && right > -26 && v < 329 && far > 246) return true;
  if (left < 0 && right > descentStart && v < 300 && far > 270) return true;
  return left < terraceLimit && right > roadLimit && v < end && far > start;
}

// The road and the playing fields already mask their grass. Cover only
// the exposed part of the verge where coarse desktop tufts would float.
export const sportsEdgePlantingCut = [
  sportsPoint(0.5, 289),
  sportsPoint(1.75, 289),
  sportsPoint(4.75, 309.5),
  sportsPoint(0.5, 310),
];

type Grid = { x: number; z: number; cols: number; rows: number; step: number };

export function sportsEdgeHeight(x: number, z: number, grid: Grid, sample: HeightAt) {
  const { step } = grid;
  if (!nearSportsEdge(x, z, step)) return;
  const cellX = grid.x + Math.floor((x - grid.x) / step) * step;
  const cellZ = grid.z + Math.floor((z - grid.z) / step) * step;
  if (!sportsEdgeCell(cellX, cellZ, step)) return;
  const fine = sportsEdgeStep;
  const left = cellX + Math.floor((x - cellX) / fine) * fine;
  const top = cellZ + Math.floor((z - cellZ) / fine) * fine;
  const u = (x - left) / fine;
  const v = (z - top) / fine;
  const ne = sportsEdgeVertex(left + fine, top, sample);
  const sw = sportsEdgeVertex(left, top + fine, sample);
  return u + v <= 1
    ? sportsEdgeVertex(left, top, sample) * (1 - u - v) + ne * u + sw * v
    : sportsEdgeVertex(left + fine, top + fine, sample) * (u + v - 1) + ne * (1 - v) + sw * (1 - u);
}

// Keep the original tile's normals along the join. Inside the refined
// surface use centred differences so adjoining tiles shade consistently.
export function replaceSportsEdge(tile: BufferGeometry, grid: Grid, sample: HeightAt) {
  const source = tile.getAttribute("position");
  const last = source.count - 1;
  const x0 = source.getX(0);
  const z0 = source.getZ(0);
  const x1 = source.getX(last);
  const z1 = source.getZ(last);
  if (x0 >= east || x1 <= west || z0 >= south || z1 <= north) return;
  const { step } = grid;
  const dx = (x1 - x0) / step;
  const dz = (z1 - z0) / step;
  const fine = sportsEdgeStep;
  const div = step / fine;
  const width = dx * div + 1;
  const vertices = new Map<number, number>();
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const sourceNormals = tile.getAttribute("normal");
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    slope = new Vector3();
  const original = tile.index!;
  let cut: BufferAttribute | undefined;

  function vertex(i: number, j: number, column: number, row: number) {
    const key = (row * div + j) * width + column * div + i;
    const existing = vertices.get(key);
    if (existing !== undefined) return existing;
    const x = x0 + (column * div + i) * fine;
    const z = z0 + (row * div + j) * fine;
    const y = sportsEdgeVertex(x, z, sample);
    const index = positions.length / 3;
    positions.push(x, y - 0.034, z);
    uvs.push((x - grid.x) / (grid.cols * step), (z - grid.z) / (grid.rows * step));
    vertices.set(key, index);

    const nw = row * (dx + 1) + column;
    const sw = nw + dx + 1;
    const u = i / div;
    const v = j / div;
    a.fromBufferAttribute(sourceNormals, nw + 1);
    b.fromBufferAttribute(sourceNormals, sw);
    if (u + v <= 1) {
      c.fromBufferAttribute(sourceNormals, nw).multiplyScalar(1 - u - v);
      c.addScaledVector(a, u).addScaledVector(b, v);
    } else {
      c.fromBufferAttribute(sourceNormals, sw + 1).multiplyScalar(u + v - 1);
      c.addScaledVector(a, 1 - v).addScaledVector(b, 1 - u);
    }
    const [lateral, length] = sportsLocal(x, z);
    const blend = Math.max(
      approachMix(lateral, length),
      sportsEase((lateral - roadLimit) * 2) *
        sportsEase((terraceLimit - lateral) * 2) *
        sportsEase((length - start) / 2) *
        sportsEase((end - length) / 2),
    );
    if (blend > 0) {
      slope
        .set(
          sportsEdgeVertex(x - fine, z, sample) - sportsEdgeVertex(x + fine, z, sample),
          2 * fine,
          sportsEdgeVertex(x, z - fine, sample) - sportsEdgeVertex(x, z + fine, sample),
        )
        .normalize();
      c.lerp(slope, blend);
    }
    c.normalize();
    normals.push(c.x, c.y, c.z);
    return index;
  }

  for (let row = 0; row < dz; row++) {
    const z = z0 + row * step;
    for (let column = 0; column < dx; column++) {
      if (!sportsEdgeCell(x0 + column * step, z, step)) continue;
      cut ??= original.clone();
      const offset = (row * dx + column) * 6;
      cut.array.fill(0, offset, offset + 6);
      for (let j = 0; j < div; j++) {
        for (let i = 0; i < div; i++) {
          const nw = vertex(i, j, column, row);
          const ne = vertex(i + 1, j, column, row);
          const sw = vertex(i, j + 1, column, row);
          const se = vertex(i + 1, j + 1, column, row);
          indices.push(nw, sw, ne, sw, se, ne);
        }
      }
    }
  }
  if (!cut) return;
  tile.setIndex(cut);
  const detail = new BufferGeometry();
  detail.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  detail.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  detail.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  detail.setIndex(indices);
  return detail;
}
