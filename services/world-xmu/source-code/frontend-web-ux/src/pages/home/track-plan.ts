import { map, span } from "./geography";

// The survey records the pitch. The six rubber lanes extend beyond its
// outline. Use the same straights and semicircles for rendering and steps.
function oval(id: number, north: boolean) {
  const { x, z } = span(map.fields.find(([way]) => way === id)![1]);
  const angle = north ? -1.12 : 0.19;
  // The final bend at Shangxian clears the curved foot of the west bank.
  // At Yanwu the corner flags must remain on the inside of the blue track.
  const length = north ? 42.6 : 48.7;
  const radius = north ? 35.4 : 34;
  const pitch = north ? { length: 105, width: 66 } : { length: 104, width: 63 };
  // The rectangular grass backing and the narrow green extension on the
  // straights meet the rubber along different edges near each corner flag.
  const turf = {
    halfLength: pitch.length / 2 + 0.75,
    halfWidth: pitch.width / 2 + 0.55,
    straight: radius - 0.23,
  };
  const outerStrip = north ? 1.26 : 0;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  return {
    x,
    z,
    north,
    angle,
    id,
    pitch,
    turf,
    outerStrip,
    length,
    radius,
    point(forward: number, lateral: number) {
      return { x: x + cos * forward - sin * lateral, z: z + sin * forward + cos * lateral };
    },
    ground(px: number, pz: number) {
      const u = px - x,
        v = pz - z;
      const along = Math.abs(u * cos + v * sin);
      const across = v * cos - u * sin;
      const r = Math.hypot(Math.max(0, along - length), across);
      if (r < radius) {
        if (north) {
          const insidePitch = along <= turf.halfLength && Math.abs(across) <= turf.halfWidth;
          const alongSide = along <= length && Math.abs(across) <= turf.straight;
          if (!insidePitch && !alongSide) return "track";
        }
        return "grass";
      }
      if (r <= radius + lanes * laneWidth + outerStrip) return "track";
    },
  };
}
export const lanes = 6,
  laneWidth = 1.16;
export const shangxian = oval(1485932619, false);
export const yanwu = oval(1485989280, true);
export const tracks = [shangxian, yanwu];

// The long edge of the sand apron follows the western bank.
export const barsStart = shangxian.point(-121, 8);
export const barsYaw = Math.atan2(0.6, 0.8) - shangxian.angle;
export function barsPoint(u: number, v: number) {
  return {
    x: barsStart.x + u * Math.cos(barsYaw) + v * Math.sin(barsYaw),
    z: barsStart.z - u * Math.sin(barsYaw) + v * Math.cos(barsYaw),
  };
}
// Inside the two trapezoids of the exercise apron. The green strip beyond
// the sand is softer than the stone steps but distinct from loose sand.
export function exerciseSurface(x: number, z: number) {
  const dx = x - barsStart.x,
    dz = z - barsStart.z;
  if (Math.abs(dx) > 51 || Math.abs(dz) > 35) return;
  const u = dx * Math.cos(barsYaw) - dz * Math.sin(barsYaw),
    v = dx * Math.sin(barsYaw) + dz * Math.cos(barsYaw);
  if (u < -1 || u > 47) return;
  const bank = u < 13 ? -1.8 - (1.66 * (u + 1)) / 14 : -3.46 - (1.78 * (u - 13)) / 34;
  if (v < bank) return;
  if (v <= 8.9 - (12.86 * Math.max(0, u - 30.5)) / 16.5) return "sand";
  if (v <= 10.15 - (13.19 * Math.max(0, u - 30.48)) / 16.68) return "track";
}
