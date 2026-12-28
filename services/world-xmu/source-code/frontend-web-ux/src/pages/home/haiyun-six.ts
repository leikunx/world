import type { InstancedMesh } from "three";
import { residencePlan } from "./east-plan";
import { terrainHeight } from "./relief";

// The archived backing predates the recessed doorway and the number
// plate above the runtime canopy. Keep its top edge and span while
// fitting its face between the existing glazing and mullions.
const legacy = { y: 3.03, setback: 1.02, width: 3.32, height: 0.82, depth: 0.62 };
const height = 0.22;
export const haiyunSixLintel = {
  y: legacy.y + (legacy.height - height) / 2,
  setback: 1.04,
  width: legacy.width,
  height,
  depth: 0.11,
} as const;

const [x, z, yaw, , buildingDepth] = residencePlan[0]!;
const cos = Math.cos(yaw);
const sin = Math.sin(yaw);
const fits = (actual: number, expected: number) => Math.abs(actual - expected) < 0.008;

// Match the existing archive after the lot transform. The other wing,
// canopy, door frames and all collision surfaces have separate owners.
export function fitHaiyunSixLintel(mesh: InstancedMesh) {
  if (mesh.userData.kind !== "block" || mesh.userData.finish) return false;
  const front = buildingDepth / 2 + legacy.setback;
  const targetX = x + front * sin;
  const targetZ = z + front * cos;
  const targetY = terrainHeight(x, z) + legacy.y;
  const matrices = mesh.instanceMatrix.array;
  for (let i = 0; i < mesh.count; i++) {
    const at = i * 16;
    if (
      !fits(matrices[at + 12]!, targetX) ||
      !fits(matrices[at + 14]!, targetZ) ||
      !fits(matrices[at + 13]!, targetY) ||
      !fits(matrices[at]!, legacy.width * cos) ||
      !fits(matrices[at + 2]!, -legacy.width * sin) ||
      !fits(matrices[at + 5]!, legacy.height) ||
      !fits(matrices[at + 8]!, legacy.depth * sin) ||
      !fits(matrices[at + 10]!, legacy.depth * cos)
    )
      continue;
    const shift = haiyunSixLintel.setback - legacy.setback;
    const scale = haiyunSixLintel.depth / legacy.depth;
    matrices[at + 12] = matrices[at + 12]! + shift * sin;
    matrices[at + 13] = matrices[at + 13]! + (haiyunSixLintel.y - legacy.y);
    matrices[at + 14] = matrices[at + 14]! + shift * cos;
    matrices[at + 5] = matrices[at + 5]! * (haiyunSixLintel.height / legacy.height);
    matrices[at + 8] = matrices[at + 8]! * scale;
    matrices[at + 10] = matrices[at + 10]! * scale;
    mesh.boundingBox = mesh.boundingSphere = null;
    mesh.instanceMatrix.needsUpdate = true;
    return true;
  }
  return false;
}
