import { Color, InstancedBufferAttribute, Matrix4, type InstancedMesh } from "three";
import { canteen } from "./nanguang-plan";

export const nanguangWindow = {
  side: -1,
  u: -8.84,
  row: 4,
  v: -3.9 - 5.09 * 4,
  width: 3.21,
  height: 2.68,
  centreHeight: 2.33,
} as const;

const c = Math.cos(canteen.yaw),
  s = Math.sin(canteen.yaw);
const wallClearance = 0.005;
const floor = canteen.base + 2 * canteen.rise;
const cuts = [floor, floor + 5.25].map((y) => {
  const centre = y + nanguangWindow.centreHeight;
  return [centre - nanguangWindow.height / 2, centre + nanguangWindow.height / 2] as const;
});
type Surface = { left: number; right: number; bottom: number; top: number };
const full: Surface = { left: -0.5, right: 0.5, bottom: -0.5, top: 0.5 };

function cutPane(part: Surface, pane: Surface): Surface[] {
  const left = Math.max(part.left, pane.left),
    right = Math.min(part.right, pane.right);
  const bottom = Math.max(part.bottom, pane.bottom),
    top = Math.min(part.top, pane.top);
  if (left >= right || bottom >= top) return [part];
  return [
    { ...part, right: left },
    { ...part, left: right },
    { left, right, bottom: part.bottom, top: bottom },
    { left, right, bottom: top, top: part.top },
  ].filter((piece) => piece.right - piece.left > 1e-5 && piece.top - piece.bottom > 1e-5);
}

// The old GLB adds decorative bands and dummy glass over the procedural hall.
// Carve only the overlaps with the existing modeled aperture. Stock geometry
// outside it, including the opposite wall and the footprint, stays in its batch.
export function clearNanguangStockWindows(mesh: InstancedMesh) {
  if (mesh.name !== "block_-3_-1_" && mesh.name !== "window_-3_-1_") return 0;
  const originals = new Map<number, Surface[]>();
  const mat = new Matrix4();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, mat);
    const m = mat.elements;
    const dx = m[12]! - canteen.x,
      dz = m[14]! - canteen.z;
    const u = dx * c - dz * s;
    if (Math.abs(u - nanguangWindow.u) > 0.37) continue;
    const v = dx * s + dz * c;
    const run = m[0]! * s + m[2]! * c;
    const rise = m[5]!;
    // Blender's façade pieces are unit boxes. Their local X runs along
    // the wall, with a small difference between the two surveyed frames.
    if (run <= 0 || rise <= 0 || Math.abs(m[1]!) + Math.abs(m[9]!) > 1e-4) continue;
    const thicknessSkew = Math.abs(m[8]! * s + m[10]! * c) / 2;
    const edge = nanguangWindow.width / 2 + thicknessSkew + wallClearance;
    const left = (nanguangWindow.v - edge - v) / run;
    const right = (nanguangWindow.v + edge - v) / run;
    if (left >= 0.5 || right <= -0.5) continue;
    let pieces = [full];
    for (const [low, high] of cuts) {
      const bottom = (low - m[13]! - wallClearance) / rise;
      const top = (high - m[13]! + wallClearance) / rise;
      pieces = pieces.flatMap((piece) => cutPane(piece, { left, right, bottom, top }));
    }
    if (pieces.length !== 1 || pieces[0] !== full) originals.set(i, pieces);
  }
  if (!originals.size) return 0;

  let count = mesh.count;
  for (const pieces of originals.values()) count += pieces.length - 1;
  const matrices = new Float32Array(count * 16);
  const colors = mesh.instanceColor && new Float32Array(count * 3);
  const color = new Color();
  const resized = new Matrix4(),
    fragment = new Matrix4();
  let write = 0;
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, mat);
    if (colors) mesh.getColorAt(i, color);
    const pieces = originals.get(i);
    if (!pieces) {
      mat.toArray(matrices, write * 16);
      if (colors) color.toArray(colors, write * 3);
      write++;
      continue;
    }
    for (const { left, right, bottom, top } of pieces) {
      fragment.makeScale(right - left, top - bottom, 1);
      fragment.setPosition((left + right) / 2, (bottom + top) / 2, 0);
      resized.multiplyMatrices(mat, fragment).toArray(matrices, write * 16);
      if (colors) color.toArray(colors, write * 3);
      write++;
    }
  }
  mesh.count = count;
  mesh.instanceMatrix = new InstancedBufferAttribute(matrices, 16);
  if (colors) mesh.instanceColor = new InstancedBufferAttribute(colors, 3);
  mesh.boundingBox = mesh.boundingSphere = null;
  return originals.size;
}
