import { xiliSouth } from "./xili-plan";

const [a, b] = [xiliSouth[0]!, xiliSouth[1]!];
const x = (a[0] + b[0]) / 2;
const z = (a[1] + b[1]) / 2;
const width = Math.hypot(b[0] - a[0], b[1] - a[1]);
const yaw = Math.atan2(a[1] - b[1], b[0] - a[0]);
const sin = Math.sin(yaw);
const cos = Math.cos(yaw);

export function xiliGatePoint(u: number, v: number): [number, number] {
  return [x + u * cos + v * sin, z - u * sin + v * cos];
}

const [outsideX, outsideZ] = xiliGatePoint(0, 1.55);
const [insideX, insideZ] = xiliGatePoint(0, -2.3);
export const xiliGate = {
  x,
  z,
  yaw,
  width,
  outside: { x: outsideX, z: outsideZ },
  inside: { x: insideX, z: insideZ },
};
// The modeled estate drive reaches North Second Road through an opening.
// P257–259 are on the public street and the stair leads to a separate porch.
export const xiliEstateExit = { x: 963, z: -284.8 };

const outsideHint = "游戏内车栏关闭。沿西里人行道离开。现实开放待核。";
const insideHint = "游戏内车栏关闭。沿铺装返回院路，经北二路出入口绕行。现实开放待核。";

export function xiliGateStatusAt(px: number, pz: number) {
  const dx = px - x;
  const dz = pz - z;
  if (Math.abs(dx * cos - dz * sin) > width / 2 + 1.6) return;
  const depth = dx * sin + dz * cos;
  if (depth < -14 || depth > 9) return;
  return depth >= 0
    ? { side: "street" as const, hint: outsideHint }
    : { side: "inside" as const, hint: insideHint };
}
