// b382472 is a label near the building centre. On site, the main steps
// bisect the two street wings at the southeast corner. Distances are in m.
export const wing = { x: -490.4, z: -151.1, yaw: 0.252 };
const u = 10.1,
  v = 7.3;
export const plaza = {
  x: wing.x + u * Math.cos(wing.yaw) + v * Math.sin(wing.yaw),
  z: wing.z - u * Math.sin(wing.yaw) + v * Math.cos(wing.yaw),
  yaw: wing.yaw + Math.PI / 4,
};

// The street photograph (085) shows isolated trunks in a paved apron.
// Suppress the old scatter and continuous hedge, keeping the avenue across
// the road. Use the same local frame as the two wings, not a world AABB.
export function onStudentPlaza(x: number, z: number) {
  const dx = x - wing.x,
    dz = z - wing.z;
  if (Math.abs(dx) > 35 || Math.abs(dz) > 34) return false;
  const u = dx * Math.cos(wing.yaw) - dz * Math.sin(wing.yaw);
  const v = dx * Math.sin(wing.yaw) + dz * Math.cos(wing.yaw);
  return u > -25 && u < 24.4 && v > -15 && v < 25 && (v < 16 || u < 18 || u + v < 44.35);
}
