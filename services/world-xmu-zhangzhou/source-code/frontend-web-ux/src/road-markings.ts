import { roadNames } from "./site-plan";
import { avenues } from "./avenues";
import { Finish as F, type Pieces } from "./kit";
import { Surface, type Land } from "./land";
import type { Plant } from "./plantings";
import { local } from "./survey";

// Generic line and crossing finish from the campus road series Y21-76.
// These approximations do not imply specific traffic rules or a survey
// of painted lines at any particular junction.
export function roads(b: Pieces, land: Land, plants: readonly Plant[]) {
  // J14-02 and F26 show pale paving in the academic courts.
  for (const road of avenues) {
    if (road.name.startsWith("凌波路")) continue;
    const n = Math.ceil(road.length / 3);
    for (let i = 0; i < n; i++) {
      const step = road.length / n,
        pos = road.at(step * (i + 0.5));
      if (road.inJunction(pos, 2) || land.at(pos.x, pos.z) !== Surface.Asphalt) continue;
      if (Math.abs(pos.x) < 72 && pos.z > 130) continue;
      b.frame(pos, 1);
      b.box(0, 0.016, 0, step + 0.058, 0.022, 0.099, 0xe4dfcf, F.Paint);
      if (i % 8 !== 0) continue;
      for (const s of [-1, 1]) {
        const r = s * (road.width * 0.5 - 0.24),
          at = local(pos, 0, r);
        if (land.at(at.x, at.z) !== Surface.Asphalt) continue;
        // Flush storm drains sit below the kerb on both sides.
        b.tier(2);
        b.box(0, 0.016, r, 0.71, 0.024, 0.324, 0x666860, F.Steel);
        for (let k = -3; k <= 3; k++)
          b.box(k * 0.093, 0.03, r, 0.057, 0.01, 0.235, 0x282d2b, F.Steel);
      }
    }
  }
  for (const p of roadNames) {
    b.frame(p);
    b.box(0, 0.317, 0, 0.694, 0.634, 0.694, 0xb7b6ae, F.Stone);
    b.box(0, 1.69, 0, 0.622, 2.109, 0.622, 0x843727, F.Brick);
    b.box(0, 2.76, 0, 0.654, 0.065, 0.654, 0x4a372d, F.Steel);
  }
  for (const sign of [-1, 1]) {
    for (let z = -83; z < 136; z += 1.5) {
      if ([-45, 2, 73, 134].some((v) => Math.abs(z - v) < 5.7)) continue;
      b.frame({ x: 361 + sign * 3.84, z, yaw: 0 }, 1);
      b.box(0, 0.084, 0, 0.24, 0.168, 1.485, 0xb5b6af, F.Stone);
    }
  }
  // Painted transverse bands terminate at the curb. The centre of every
  // three-way junction is kept clear between the incoming marks.
  for (const [x, z, yaw] of [
    [-204, 130, 0],
    [195, 130, 0],
    [361, 130, 0],
    [-204, -92, 0],
    [195, -91, 0],
    [361, -78, 0],
    [620, -78, 0],
    [-216, 140, Math.PI / 2],
    [207, 140, Math.PI / 2],
    [349, 140, Math.PI / 2],
    [374, -88, Math.PI / 2],
    [608, -88, Math.PI / 2],
  ] as const) {
    const p = { x, z, yaw };
    b.frame(p, 1);
    for (let i = -4; i <= 4; i++) {
      const q = local(p, i * 0.76, 0);
      if (land.at(q.x, q.z) === Surface.Asphalt)
        b.box(i * 0.76, 0.022, 0, 0.38, 0.021, 2.74, 0xd7d3c6, F.Paint);
    }
  }
  // White edging follows the ellipse of the science forecourt, interrupted
  // where a side path reaches the grass. Kerb height is an estimate.
  for (let i = 0; i < 124; i++) {
    const t = -1.685 + i * 0.0249;
    const x = -20 + 27.67 * Math.cos(t),
      z = -415 + 39.63 * Math.sin(t);
    if (land.at(x, z) === Surface.Asphalt) continue;
    b.frame({ x, z, yaw: Math.atan2(-39.63 * Math.cos(t), -27.67 * Math.sin(t)) }, 2);
    const length = 0.0249 * Math.hypot(39.63 * Math.cos(t), 27.67 * Math.sin(t));
    b.box(0, 0.065, 0, length + 0.012, 0.13, 0.174, 0xd4cec0, F.Stone);
  }
  for (const tree of plants) {
    if (
      !tree.avenue ||
      land.at(tree.x, tree.z) === Surface.Grass ||
      land.at(tree.x, tree.z) === Surface.Forest
    )
      continue;
    b.frame({ ...tree, yaw: tree.avenue.yaw }, 2);
    b.box(0, 0.007, 0, 1.46, 0.021, 1.46, 0x514032, F.Timber);
    for (const s of [-1, 1]) {
      b.box(0, 0.027, 0.763 * s, 1.66, 0.079, 0.12, 0xc5b9a5, F.Stone);
      b.box(0.763 * s, 0.027, 0, 0.12, 0.079, 1.41, 0xc5b9a5, F.Stone);
    }
  }
  b.frame();
}
