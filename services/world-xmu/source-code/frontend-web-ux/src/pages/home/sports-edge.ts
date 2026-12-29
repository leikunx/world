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
const start = 43,
  end = 338,
  roadLimit = -15,
  terraceLimit = -3;

// The western road and its shoulders fit between the buildings and the
// courts. A four-metre grid diagonal can reach back into the foundations.
// Only interpolate the outer edge of the road on the finer local mesh.
function roadMix(u: number, v: number) {
  return sportsEase((u - roadLimit) / 6) * sportsEase(terraceLimit - u) *
    sportsEase((v - start) / 8) * sportsEase((end - v) / 6);
}

function sportsEdgeVertex(x: number, z: number, sample: HeightAt) {
  const [u, v] = sportsLocal(x, z);
  const ground = sample(x, z);
  const mix = approachMix(u, v);
  const road = roadMix(u, v);
  const base = road ? ground + (sample(...sportsPoint(-2, v)) - ground) * road : ground;
  if (!mix) return base;
  const approach = approachGrade(u, v, sample(1344, -552), sample(1260, -460));
  return base + (approach - base) * mix;
}

// Refine complete coarse cells, so the unchanged perimeter has the same
// elevation and diagonal as the surrounding survey. Both the height query
// and paving use the same half-metre triangles as the rendered ground.
const [west, north] = [sportsPoint(roadLimit, start)[0], sportsPoint(0, start)[1]];
const [east, south] = [sportsPoint(10, end)[0], -426];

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
  if (left < 0 && right > descentStart && v < 328 && far > 253) return true;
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
      roadMix(lateral, length),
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
