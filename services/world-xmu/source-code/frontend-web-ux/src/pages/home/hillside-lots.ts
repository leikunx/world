import type { Block } from "./east-plan";

// Gaps in the base model confirmed by comparing rows in the university
// illustration with the aerial and street views. Metres in the game frame.
// Jingxian 5 is under the canopy. Its massing is the least certain.
export const hillsideLots: Record<string, Block> = {
  b390590: [-668, -552, -0.407, 16.4, 11.2], // 大南 4
  b390908: [-578.5, -461.3, -0.412, 24.2, 8.1], // 丰庭 3
  b391407: [-483.6, -566.6, -0.43, 18, 8.5], // 敬贤 5
};

export function nearHillsideHome(x: number, z: number) {
  if (x < -684 || x > -466 || z < -582 || z > -448) return false;
  return Object.values(hillsideLots).some(([u, v, angle, w, d]) => {
    const a = x - u,
      b = z - v;
    const co = Math.cos(angle),
      si = Math.sin(angle);
    return Math.abs(a * co - b * si) < w / 2 + 2 && Math.abs(a * si + b * co) < d / 2 + 2;
  });
}
