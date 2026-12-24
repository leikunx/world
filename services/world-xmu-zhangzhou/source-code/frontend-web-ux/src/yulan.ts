import { local } from "./survey";

// 110. The round end points toward Lingbo Road. The two rows in
// P and M have been registered to the visible corners of the wings.
export const yulan = { x: 89, z: -260.5, yaw: 0.816 };
const at = (u: number, v: number) => local(yulan, u, v);
export const yulanEdge = [
  at(26, -12),
  at(26, 12),
  ...Array.from({ length: 33 }, (_, i) => {
    const t = (Math.PI * i) / 32;
    return at(-12 * Math.sin(t), 12 * Math.cos(t));
  }),
];
export const yulanTrees = [-5, 0, 5].flatMap((v) => [-1, 6, 13, 20].map((u) => at(u, v)));
