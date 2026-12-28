import { staffPlan } from "./east-plan";

// Keep the 4.10 m stair and another 0.20 m on each side clear.
const porchHalfWidth = 2.25;
const porchBegin = 1.12;
const porchEnd = 8.9;
const shrubOverhang = 0.45;
const porches = staffPlan.map(([x, z, yaw, , depth]) => ({
  x,
  z,
  cos: Math.cos(yaw),
  sin: Math.sin(yaw),
  front: depth / 2,
}));

export function overlapsNorthStaffPorch(
  { x, z }: { x: number; z: number },
  yaw: number,
  width: number,
  depth: number,
) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const bedHalfWidth = width / 2 + shrubOverhang;
  const bedHalfDepth = depth / 2 + shrubOverhang;
  return porches.some((porch) => {
    const dx = x - porch.x;
    const dz = z - porch.z;
    const u = dx * porch.cos - dz * porch.sin;
    const v = dx * porch.sin + dz * porch.cos - porch.front;
    const along = Math.abs(cos * porch.cos + sin * porch.sin);
    const across = Math.abs(cos * porch.sin - sin * porch.cos);
    const halfWidth = bedHalfWidth * along + bedHalfDepth * across;
    const halfDepth = bedHalfWidth * across + bedHalfDepth * along;
    return (
      Math.abs(u) < porchHalfWidth + halfWidth &&
      v + halfDepth > porchBegin &&
      v - halfDepth < porchEnd
    );
  });
}
