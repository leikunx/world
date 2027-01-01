import type { InstancedMesh } from "three";
import { libraryFrame, libraryPoint } from "./library-frame";

// The Blender archive groups by tile and material. In the source plan the
// stacks end at v = -5.5 and their outer window bays start at |u| = 32.51.
// This envelope contains the two towers (including the side windows),
// central arch and upper flight, leaving the reading rooms in place.
export function libraryPlacement(x: number, z: number) {
  const u = x + 834;
  const v = z + 448;
  if (Math.abs(u) > 31 || v < -5 || v > 9.63) return;
  return libraryPoint(u * libraryFrame.scale, v);
}

export function alignLibrary(mesh: InstancedMesh, graded = false) {
  if (!mesh.name.endsWith("_-4_-3_") && mesh.name !== "block_-4_-2_") return 0;
  const m = mesh.instanceMatrix.array;
  const { yaw, scale } = libraryFrame;
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  let moved = 0;
  for (let i = 0; i < mesh.count * 16; i += 16) {
    const p = libraryPlacement(m[i + 12]!, m[i + 14]!);
    if (!p) continue;
    // Scale along the old facade before rotating, including the basis
    // of the turned jambs and eaves. Keep rise and tread depth unchanged.
    for (let j = i; j < i + 12; j += 4) {
      const x = m[j]! * scale,
        z = m[j + 2]!;
      m[j] = x * c + z * s;
      m[j + 2] = z * c - x * s;
    }
    // The old terrain schedule is for the south lawn. Along the new slope
    // it falls short by up to 1.56 m at the towers and 0.15 m at the stairs.
    // Extend only the bases of boxes that start on the lot plane. Leave
    // all tread and roof heights, and the flat sandbox, unchanged.
    const kind = mesh.userData.kind;
    if (graded && (kind === "block" || kind === "wall") && m[i + 13] === m[i + 5]! / 2) {
      const extra = kind === "wall" ? 1.6 : 0.2;
      m[i + 5] = m[i + 5]! + extra;
      m[i + 13] = m[i + 13]! - extra / 2;
    }
    m[i + 12] = p.x;
    m[i + 14] = p.z;
    moved++;
  }
  return moved;
}
