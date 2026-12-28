import { revisedGround } from "./edition";
import type { Walker } from "@libraries/xmu-traveler/pedestrians";

// Short, independently phased circuits on open pavement. Clockwise and
// anticlockwise ends are circular so no one reverses through a planted foot.
export const promenades = [
  // a, b, c, d, phase in metres, speed
  [162, -32.25, 124, -32.25, 4.1, 1.27],
  [142.25, -46, 142.25, -14, 19, 1.09],
  [109, -40.95, 84, -40.95, 38, 1.34],
  [69, -82, 69, -111, 9.4, 1.08],
  revisedGround
    ? ([13, -66, 54, -66, 3.5, 1.29] as const)
    : ([13, -54, 54, -54, 3.5, 1.29] as const),
  // Through the middle of the sheltered crossing, clear of both rows of piers.
  [14, 20, 73, 20, 42, 1.18],
  [58, 68.5, 126, 68.5, 12, 1.08],
  [-64, -89, -66, -39, 23.6, 1.81],
  [-36, -1.75, -4, -1.75, 57, 1.27],
  // Leave the narrow lake bridge clear. A second life-area path runs west toward lunch.
  [121, 99.2, 64, 99.2, 19, 1.12],
] as const;
const radius = 0.44;
export function walkers() {
  const people: Walker[] = [];
  const steps = promenades.map(([a, b, c, d, phase, speed], id) => {
    const distance = Math.hypot(c - a, d - b),
      span = distance + Math.PI * radius;
    const ux = (c - a) / distance,
      uz = (d - b) / distance;
    const scale = 0.91 + 0.021 * ((id * 5) % 7);
    const actor: Walker = {
      id,
      x: a,
      z: b,
      yaw: 0,
      scale,
      distance: 0,
      pace: speed,
      look: 0,
      stride: scale * (speed > 1.6 ? 1.46 : 1.25),
    };
    people.push(actor);
    return (dt: number, x: number, z: number) => {
      const dx = x - actor.x,
        dz = z - actor.z;
      const ahead = dx * Math.sin(actor.yaw) - dz * Math.cos(actor.yaw);
      const side = dx * Math.cos(actor.yaw) + dz * Math.sin(actor.yaw);
      const wait = ahead > 0 && ahead < 1.64 && Math.abs(side) < 0.73;
      const facing = ahead > 0 && ahead < 3.1 && Math.abs(side) < 1.52;
      actor.look += ((facing ? Math.atan2(side, ahead) : 0) - actor.look) * Math.min(1, dt * 5);
      actor.pace += Math.min(dt * 1.8, Math.max(-dt * 4.25, (wait ? 0 : speed) - actor.pace));
      actor.distance += actor.pace * dt;
      const t = (phase + actor.distance) % (span * 2),
        r = t % span,
        back = t >= span;
      const ang = Math.max(0, r - distance) / radius;
      const travel = Math.min(distance, r) + Math.sin(ang) * radius;
      const shift = radius * Math.cos(ang) * (back ? -1 : 1);
      const axial = back ? distance - travel : travel;
      actor.x = a + ux * axial - uz * shift;
      actor.z = b + uz * axial + ux * shift;
      actor.yaw = Math.atan2(ux, -uz) + (back ? Math.PI : 0) - ang;
    };
  });
  return {
    people,
    step(dt: number, x: number, z: number) {
      for (const step of steps) step(dt, x, z);
    },
  };
}
