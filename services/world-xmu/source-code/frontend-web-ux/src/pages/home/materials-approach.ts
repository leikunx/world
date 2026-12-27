// 065 follows the glazed doors and paving in college-west.ts. 066 follows
// the south-facing public porch on OSM 560035880, face 1 in frontagePlan.
const shengnuo = {
  key: "b389839",
  x: -664.85,
  z: -693.85,
  axis: 1.1836,
  door: 1.53,
  walk: 8.7,
};
const lingfeng = {
  key: "b389842",
  x: -693.6,
  z: -688.85,
  axis: -0.3829670021,
  door: 0.63,
  walk: 7,
};
const sites = [shengnuo, lingfeng].map((site) => ({
  ...site,
  sin: Math.sin(site.axis),
  cos: Math.cos(site.axis),
}));

export function materialsApproach(x: number, z: number): string | undefined {
  if (x < -712 || x > -650 || z < -705 || z > -670) return;
  for (const site of sites) {
    const dx = x - site.x;
    const dz = z - site.z;
    const along = Math.abs(dx * site.cos - dz * site.sin);
    const front = dx * site.sin + dz * site.cos;
    if (site.key === shengnuo.key) {
      // Include the stair, the plaque, and the turn off the road onto the paving.
      if (front >= 1.65 && front <= 12.8 && along <= (front <= 11.6 ? 6.95 : 4.6)) return site.key;
    } else if (front >= 0.85 && front <= 13) {
      // The open strip in front of the short awning widens past the planters.
      const halfWidth = Math.min(13, 6.65 + 2.4 * Math.max(0, front - 2.8));
      if (along <= halfWidth) return site.key;
    }
  }
}

export function materialsWalk(key: string) {
  const site = sites.find((site) => site.key === key);
  if (!site) return;
  return {
    x: site.x + site.walk * site.sin,
    z: site.z + site.walk * site.cos,
    entrance: { x: site.x + site.door * site.sin, z: site.z + site.door * site.cos },
    yaw: -site.axis,
    pitch: 0.025,
  };
}
