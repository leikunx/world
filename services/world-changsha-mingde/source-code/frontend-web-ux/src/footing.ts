import { allowed, headroom, surface, type State, move } from "./navigation";
import { bridgeAt, schoolAt } from "./school-plan";
import { inside, pond } from "./site";
import { onSite } from "./district/extent";
export type Ride = "bike" | "car";
export const feet = (st: State) => (st.rise > 0 ? 0.265 + st.rise : surface(st.x, st.z));
export const heading = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

// Check the swept vehicle footprint, not just a point in the driver's seat.
// Avoid crossing a riser with a single wheel, mounting in a classroom,
// turning through a wall or leaving the rider on an unsupported landing.
export function fits(x: number, z: number, yaw: number, ride: Ride) {
  if (!allowed(x, z) || schoolAt(x, z, 0.1) || bridgeAt(x, z)) return false;
  const level = surface(x, z);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const cart = ride === "car",
    half = cart ? 0.73 : 0.1,
    length = cart ? 1.8 : 0.76;
  const columns = cart ? 3 : 1,
    rows = cart ? 7 : 3;
  for (let i = 0; i <= columns; i++)
    for (let k = 0; k <= rows; k++) {
      const a = half * ((2 * i) / columns - 1),
        b = length * ((2 * k) / rows - 1);
      const u = x + a * c + b * s,
        v = z + a * s - b * c;
      if (!allowed(u, v) || Math.abs(surface(u, v) - level) > 0.128 || inside(u, v, pond))
        return false;
    }
  return true;
}

export function stride(
  st: State,
  ride: Ride | undefined,
  dt: number,
  advance: number,
  side: number,
  lift: number,
  run: boolean,
  yaw: number,
) {
  const step = Math.min(0.1, dt);
  if (!ride || st.flying) {
    if (yaw) st.yaw = heading(st.yaw + yaw * step * 1.8);
    move(st, step, advance, side, lift, run);
    return;
  }
  const speed = ride === "bike" ? (run ? 13.8 : 8.6) : run ? 18.8 : 11.7;
  const distance = step * advance * speed * (advance < 0 ? 0.53 : 1);
  const turn = step * (side + yaw) * (ride === "bike" ? 1.93 : 1.31) * (advance < 0 ? -1 : 1);
  const count = Math.max(1, Math.ceil((Math.abs(distance) + Math.abs(turn) * 2) / 0.18));
  for (let i = 0; i < count; i++) {
    const angle = heading(st.yaw + turn / count);
    if (turn && fits(st.x, st.z, angle, ride)) st.yaw = angle;
    if (!distance) continue;
    const x = st.x + (Math.sin(st.yaw) * distance) / count,
      z = st.z - (Math.cos(st.yaw) * distance) / count;
    if (fits(x, z, st.yaw, ride)) {
      st.x = x;
      st.z = z;
    }
  }
}
export function turnRide(st: State, angle: number, ride: Ride | undefined) {
  if (!ride || fits(st.x, st.z, angle, ride)) st.yaw = angle;
}

export const canLeap = (st: State) =>
  !st.flying &&
  !st.rise &&
  onSite(st.x, st.z) &&
  !schoolAt(st.x, st.z, 0.3) &&
  headroom(st.x, st.z, 0.72);
export const hangTime = 0.76;
export function leapAt(seconds: number) {
  return seconds >= 0 && seconds < hangTime ? 4.905 * seconds * (hangTime - seconds) : 0;
}
