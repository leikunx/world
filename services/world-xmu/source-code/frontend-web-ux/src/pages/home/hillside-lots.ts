import { blockOutline, type Block } from "./east-plan";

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

// OSM 560035888. Both viewers seat the shell on the centre of its bounds.
export const lingyunTen = {
  center: [-317.9, -600.75] as const,
  front: [-323.3, -591.5] as const,
  yaw: Math.atan2(4, 39.8),
  width: Math.hypot(39.8, 4),
};

// Local +X follows the long edge of the former activity court. The open
// strip to its east runs just inside the bend in Lingyun North Road.
export const cycleCourt = { x: -331.6, z: -577.9, yaw: 0.098, width: 40.2, depth: 17.72 };
export const cycleCourtOutline = blockOutline([
  cycleCourt.x,
  cycleCourt.z,
  cycleCourt.yaw,
  cycleCourt.width,
  cycleCourt.depth,
]);

export function onCycleCourt(x: number, z: number) {
  const dx = x - cycleCourt.x,
    dz = z - cycleCourt.z;
  if (Math.abs(dx) > 31 || Math.abs(dz) > 18) return false;
  const co = Math.cos(cycleCourt.yaw),
    si = Math.sin(cycleCourt.yaw);
  const u = dx * co - dz * si;
  return u > -24 && u < 29 && Math.abs(dx * si + dz * co) < 12.5;
}
