import { Vector3, type Box3, type Matrix4 } from "three";
import type { fieldStairContact } from "./field-plan";

type Stair = NonNullable<ReturnType<typeof fieldStairContact>>;
type Face = [Vector3, Vector3, Vector3];

export function stairShell() {
  const origin = new Vector3(),
    longitudinal = new Vector3(),
    transverse = new Vector3();
  const first = Array.from({ length: 8 }, () => new Vector3());
  const second = Array.from({ length: 8 }, () => new Vector3());

  function clip(
    input: Vector3[],
    count: number,
    output: Vector3[],
    axis: "x" | "z",
    edge: number,
    sign: number,
  ) {
    let size = 0;
    let a = input[count - 1]!;
    let da = (a[axis] - edge) * sign;
    for (let i = 0; i < count; i++) {
      const b = input[i]!;
      const db = (b[axis] - edge) * sign;
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        output[size++]!.lerpVectors(a, b, da / (da - db));
      }
      if (db >= 0) output[size++]!.copy(b);
      a = b;
      da = db;
    }
    return size;
  }

  function coordinate(at: number, a: number, b: number, c: number, limit: Box3, upper: boolean) {
    const { min, max } = limit;
    return (
      at +
      a * (a >= 0 === upper ? max.x : min.x) +
      b * (b >= 0 === upper ? max.y : min.y) +
      c * (c >= 0 === upper ? max.z : min.z)
    );
  }

  return (
    stair: Stair,
    matrix: Matrix4,
    bounds: Box3,
    shell: readonly [Vector3, Vector3][],
    faces: readonly Face[],
    floor: number,
    rise: number,
    clearance: number,
  ) => {
    const m = matrix.elements;
    const px = m[12]!,
      pz = m[14]!;
    stair.project(px, pz, origin);
    stair.project(px + 1, pz, longitudinal);
    stair.project(px, pz + 1, transverse);
    longitudinal.sub(origin);
    transverse.sub(origin);
    const ax = longitudinal.x * m[0]! + transverse.x * m[2]!,
      bx = longitudinal.x * m[4]! + transverse.x * m[6]!,
      cx = longitudinal.x * m[8]! + transverse.x * m[10]!,
      az = longitudinal.z * m[0]! + transverse.z * m[2]!,
      bz = longitudinal.z * m[4]! + transverse.z * m[6]!,
      cz = longitudinal.z * m[8]! + transverse.z * m[10]!;
    const left = coordinate(origin.x, ax, bx, cx, bounds, false),
      right = coordinate(origin.x, ax, bx, cx, bounds, true),
      near = coordinate(origin.z, az, bz, cz, bounds, false),
      far = coordinate(origin.z, az, bz, cz, bounds, true);
    const width = stair.treadHalfWidth;
    const halfWidth = stair.f.width / 2;
    if (near > width || far < -width) return clearance;
    const low = coordinate(m[13]!, m[1]!, m[5]!, m[9]!, bounds, false);
    let projected = false;
    for (const { from, to, y } of stair.treads) {
      if (left > to || right < from || Math.abs(y - floor) > rise || low - y >= clearance) continue;
      // With the entire boot on one tread, the existing vertex samples give
      // the exact minimum. Clip only where the shell can span a tread edge.
      if (left >= from && right <= to && near >= -halfWidth && far <= halfWidth) continue;
      if (!projected) {
        for (const [local, point] of shell) {
          point.set(
            origin.x + ax * local.x + bx * local.y + cx * local.z,
            m[1]! * local.x + m[5]! * local.y + m[9]! * local.z + m[13]!,
            origin.z + az * local.x + bz * local.y + cz * local.z,
          );
        }
        projected = true;
      }
      for (const [a, b, c] of faces) {
        if (
          Math.min(a.y, b.y, c.y) - y >= clearance ||
          Math.min(a.x, b.x, c.x) > to ||
          Math.max(a.x, b.x, c.x) < from ||
          Math.min(a.z, b.z, c.z) > width ||
          Math.max(a.z, b.z, c.z) < -width
        )
          continue;
        first[0]!.copy(a);
        first[1]!.copy(b);
        first[2]!.copy(c);
        let count = clip(first, 3, second, "x", from, 1);
        if (count) count = clip(second, count, first, "x", to, -1);
        if (count) count = clip(first, count, second, "z", -width, 1);
        if (count) count = clip(second, count, first, "z", width, -1);
        for (let i = 0; i < count; i++) clearance = Math.min(clearance, first[i]!.y - y);
      }
    }
    return clearance;
  };
}
