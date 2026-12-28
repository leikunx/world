import { InstancedBufferAttribute, Matrix4, type InstancedMesh } from "three";
import { terrainHeight } from "./relief";
import { softwareArcade } from "./software-arcade";

// The low wing predates the covered bay. Its centre box, ground bands and
// facade ribs are packed with nearby lots by geometry and survey tile.
const { x, z, width, depth, yaw, back, returnWall, returnStart, ceiling } = softwareArcade;
const cos = Math.cos(yaw);
const sin = Math.sin(yaw);
const backingSetback = 0.55;
const fits = (a: number, b: number) => Math.abs(a - b) < 0.006;

type HorizontalBounds = readonly [west: number, east: number, north: number, south: number];

function reserve(attribute: InstancedBufferAttribute, needed: number) {
  if (attribute.count >= needed) return attribute;
  const { array, itemSize, normalized, meshPerAttribute, usage } = attribute;
  const ArrayType = array.constructor as new (length: number) => typeof array;
  const larger = new ArrayType(needed * itemSize);
  larger.set(array);
  return new InstancedBufferAttribute(larger, itemSize, normalized, meshPerAttribute).setUsage(
    usage,
  );
}

function vertical(matrix: Matrix4, bottom: number, top: number) {
  matrix.elements[5] = top - bottom;
  matrix.elements[13] = (top + bottom) / 2;
}

function addBacking(
  mesh: InstancedMesh,
  index: number,
  source: Matrix4,
  width: number,
  depth: number,
  bottom: number,
  top: number,
  keepUpper: boolean,
) {
  const northOfPane = returnStart - backingSetback;
  const bounds: HorizontalBounds[] = [
    [-width / 2, width / 2, -depth / 2, northOfPane],
    [returnWall + backingSetback, width / 2, northOfPane, back - backingSetback],
    // Carry the original long west face past the north panel's recessed backing.
    [-width / 2, -width / 2 + 0.12, northOfPane, returnStart],
  ];
  const needed = mesh.count + bounds.length - (keepUpper ? 0 : 1);
  mesh.instanceMatrix = reserve(mesh.instanceMatrix, needed);
  if (mesh.instanceColor) mesh.instanceColor = reserve(mesh.instanceColor, needed);
  const part = new Matrix4();
  let next = mesh.count;
  for (const [i, [west, east, north, south]] of bounds.entries()) {
    const write = !keepUpper && i === 0 ? index : next++;
    const elements = part.copy(source).elements;
    const u = (west + east) / 2;
    const v = (north + south) / 2;
    elements[12] += u * cos + v * sin;
    elements[14] += v * cos - u * sin;
    elements[0] *= (east - west) / width;
    elements[2] *= (east - west) / width;
    elements[8] *= (south - north) / depth;
    elements[10] *= (south - north) / depth;
    vertical(part, bottom, top);
    mesh.setMatrixAt(write, part);
    const colors = mesh.instanceColor;
    if (write !== index) colors?.copyAt(write, colors, index);
  }
  mesh.count = needed;
}

/** Open the west low wing's original shell before indexing roof surfaces. */
export function openSoftwareArcade(mesh: InstancedMesh) {
  const wall = mesh.userData.kind === "wall" && mesh.name === "wall_4_1_";
  const facade = mesh.userData.kind === "block" && mesh.name === "block_4_1_";
  if ((!wall && !facade) || mesh.userData.finish) return 0;

  const base = terrainHeight(x, z);
  const firstFloor = base + ceiling;
  const roof = base + 10.65;
  let changed = 0;
  const matrix = new Matrix4();
  const count = mesh.count;
  for (let index = 0; index < count; index++) {
    mesh.getMatrixAt(index, matrix);
    const m = matrix.elements;
    const dx = m[12] - x;
    const dz = m[14] - z;
    const u = dx * cos - dz * sin;
    const v = dx * sin + dz * cos;
    if (Math.abs(u) > width / 2 + 0.2 || Math.abs(v) > depth / 2 + 0.2) continue;
    const w = m[0] / cos;
    const d = m[10] / cos;
    if (!fits(m[2], -w * sin) || !fits(m[8], d * sin)) continue;

    const bottom = m[13] - m[5] / 2;
    const top = m[13] + m[5] / 2;
    if (fits(u, 0) && fits(v, 0)) {
      if (
        wall &&
        fits(w, width) &&
        fits(d, depth) &&
        fits(top, roof) &&
        bottom < firstFloor - 0.006
      ) {
        addBacking(mesh, index, matrix, w, d, bottom, firstFloor, true);
        vertical(matrix, firstFloor, top);
      } else if (
        facade &&
        top < firstFloor &&
        ((fits(w, width + 0.6) && fits(d, depth + 0.61)) ||
          (fits(w, width + 1.04) && fits(d, depth + 1.12)))
      ) {
        addBacking(mesh, index, matrix, w, d, bottom, top, false);
        changed++;
        continue;
      } else continue;
    } else {
      const front = fits(v, depth / 2 + 0.12);
      const westReturn = fits(u, -width / 2 - 0.14) && v > returnStart;
      const eastEdge = fits(u, width / 2 + 0.14) && v > back;
      if (
        !facade ||
        !(front || westReturn || eastEdge) ||
        !fits(top, roof) ||
        bottom >= firstFloor - 0.006
      )
        continue;
      vertical(matrix, firstFloor, top);
    }
    mesh.setMatrixAt(index, matrix);
    changed++;
  }
  if (changed) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.boundingBox = mesh.boundingSphere = null;
  }
  return changed;
}
