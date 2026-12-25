import { airBase, allowed, surface, type State } from "./navigation";

const clamp = (u: number) => Math.max(0, Math.min(1, u));
function ramp(a: number, b: number, t: number) {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}
export type AirPose = {
  phase: "launch" | "descent" | "touchdown";
  height: number;
  blend: number;
  canopy: number;
  flare: number;
  compression: number;
  thrust: number;
};

// Only enter after landOrFly has checked the column. Keep a fixed horizontal
// target. The reference altitude is above the campus datum, while the running
// track and elevated forecourts can be metres below or above that datum.
export function flightPath(st: State, target: State, initial?: AirPose) {
  const up = target.flying;
  const floor = surface(st.x, st.z);
  const from = initial?.height ?? (st.flying ? airBase + st.altitude : floor);
  const baseBlend = initial?.blend ?? Number(st.flying);
  const gap = Math.max(0, from - floor);
  const duration = up
    ? 1.38
    : Math.min(2.88, Math.max(0.42, Math.sqrt(gap) * 0.76), 2.05 + Math.sqrt(gap) * 0.085);
  const settle = up ? 0 : 0.44;
  const startPitch = st.pitch;
  let elapsed = 0,
    lastPitch = startPitch,
    lift = 0,
    done = false;
  function advance(dt: number, climb = 0): AirPose {
    elapsed = Math.min(duration + settle, elapsed + dt);
    const u = clamp(elapsed / duration);
    // Feet push off after a short weight shift. On descent the integral of
    // 12u(1-u)² gives a quick drop followed by a long, soft final flare.
    const fraction = up ? ramp(0.095, 1, u) : u * u * (6 + u * (-8 + 3 * u));
    if (up && climb) {
      const extra = Math.max(-8, Math.min(119, lift + climb * 15 * dt));
      if (extra <= lift || allowed(st.x, st.z, target.altitude + extra)) lift = extra;
    }
    const to = up ? airBase + target.altitude + lift : floor;
    const height =
      u === 1 ? to : Math.min(Math.max(from, to), Math.max(floor, from + (to - from) * fraction));
    const blend = up
      ? baseBlend + (1 - baseBlend) * ramp(0.04, 0.82, u)
      : baseBlend * (1 - ramp(0.57, 1, u));
    const pitch = startPitch + (target.pitch - startPitch) * ramp(0.04, 0.97, u);
    // Retain any look input made during the manoeuvre.
    st.pitch = Math.max(-1.43, Math.min(1.42, st.pitch + (pitch - lastPitch)));
    lastPitch = pitch;
    st.flying = up || u < 1;
    st.altitude = st.flying ? Math.max(0.001, height - airBase) : 0;
    const time = elapsed - duration;
    const flare = up ? 0 : ramp(0.39, 0.76, u) * (1 - ramp(0.86, 1, u));
    const canopy = up ? 0 : ramp(2.7, 6.5, gap) * ramp(0.015, 0.29, u) * (1 - ramp(0.75, 0.976, u));
    const compression = up
      ? ramp(0, 0.105, u) * (1 - ramp(0.105, 0.235, u))
      : ramp(-0.065, 0.105, time) * (1 - ramp(0.105, settle, time));
    const thrust = up ? ramp(0.04, 0.24, u) * (1 - ramp(0.48, 0.89, u)) : flare;
    done = elapsed >= duration + settle - 1e-8;
    return {
      phase: up ? "launch" : time < 0 ? "descent" : "touchdown",
      height,
      blend,
      canopy,
      flare,
      compression,
      thrust,
    };
  }
  return {
    advance,
    up,
    target,
    get done() {
      return done;
    },
  };
}
