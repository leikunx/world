// Local coordinates match the existing staircase, in game metres.
export const lianxingFrame = [-566.3, 37.15, -0.3267] as const;
export const lianxingStairFoot = {
  u: -11.675,
  v: 3.8,
  lip: 6.78,
  toe: 7.73,
  first: -10.55,
} as const;

const [x, z, axis] = lianxingFrame;
const c = Math.cos(axis),
  s = Math.sin(axis);
export function lianxingPoint(u: number, v: number) {
  return { x: x + u * c + v * s, z: z - u * s + v * c };
}

const { u, v, lip, toe } = lianxingStairFoot;
const stand = lianxingPoint(u, toe + 0.92);
const platform = lianxingPoint(u, (lip + v) / 2);
const pitch = -0.13;
export const lianxingApproachHint =
  "直上两级矮石阶，到平台靠玻璃窗的内侧梯口，再向右转上第一段外梯。";
export const lianxingTurnHint =
  "第一段从靠玻璃窗的扶手开口向东偏南上行。下楼从平台的矮石阶回步道。";
export const lianxingStairStart = [stand, -axis, pitch] as const;
export const lianxingStairVisit = {
  walk: [stand.x, stand.z],
  look: [platform.x, platform.z],
  pitch,
  access: { label: "联兴楼 · 室外楼梯", hint: lianxingApproachHint },
};
