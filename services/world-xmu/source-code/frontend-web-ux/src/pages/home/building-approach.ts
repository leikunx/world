// Both entrance frames face local +Z. The 025 frame is from the lake-facing
// façade. The 024 frame is from the open classroom entrance and its paving.
export const zuyingFrame = [-746.43, -281.13, 1.16] as const;
export const lakePortico = { z: 1.34, stairWidth: 6.24 };
export const zhongMingxuanEntrance = {
  x: -818.4,
  z: -210.2,
  yaw: Math.atan2(-22.4, 50.8),
  approach: 8.5,
};

const [zuyingX, zuyingZ, zuyingYaw] = zuyingFrame;
const zuyingSin = Math.sin(zuyingYaw);
const zuyingCos = Math.cos(zuyingYaw);
const classroomSin = Math.sin(zhongMingxuanEntrance.yaw);
const classroomCos = Math.cos(zhongMingxuanEntrance.yaw);

const zuyingDoorFront = lakePortico.z + 0.51;
const onZuyingCenterline = (v: number) => [zuyingX + v * zuyingSin, zuyingZ + v * zuyingCos];
export const zuyingEntrance = {
  walk: onZuyingCenterline(6),
  look: onZuyingCenterline(zuyingDoorFront),
  pitch: -0.15,
};

export function buildingApproach(x: number, z: number): "b382419" | "b382417" | undefined {
  const dx = x - zuyingX,
    dz = z - zuyingZ;
  if (Math.abs(dx) < 9 && Math.abs(dz) < 8) {
    const v = dx * zuyingSin + dz * zuyingCos;
    const u = dx * zuyingCos - dz * zuyingSin;
    if (v >= lakePortico.z + 0.28 && v <= 6.8 && Math.abs(u) <= lakePortico.stairWidth / 2 + 0.32)
      return "b382419";
  }
  const cx = x - zhongMingxuanEntrance.x,
    cz = z - zhongMingxuanEntrance.z;
  if (Math.abs(cx) < 7 && Math.abs(cz) < 10) {
    const v = cx * classroomSin + cz * classroomCos;
    const u = cx * classroomCos - cz * classroomSin;
    if (v >= 0.44 && v <= zhongMingxuanEntrance.approach + 0.25 && Math.abs(u) <= 2.24)
      return "b382417";
  }
}

export function zuyingGlassEye(x: number, z: number, clearance: number) {
  const dx = x - zuyingX,
    dz = z - zuyingZ;
  if (Math.abs(dx) > 6 || Math.abs(dz) > 6) return;
  const v = dx * zuyingSin + dz * zuyingCos;
  // Include the door handles in the clearance. Fade the shift at the side
  // columns so rounding the corner cannot jump the eye across the façade.
  const limit = zuyingDoorFront + clearance;
  if (v < lakePortico.z || v >= limit) return;
  const u = Math.abs(dx * zuyingCos - dz * zuyingSin);
  if (u >= 2.8) return;
  const shift = (limit - v) * Math.min(1, (2.8 - u) / 0.3);
  return { x: x + shift * zuyingSin, z: z + shift * zuyingCos };
}
