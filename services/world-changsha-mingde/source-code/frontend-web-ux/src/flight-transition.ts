import {
  airBase,
  allowed,
  cruiseAltitude,
  manualLiftSpeed,
  surface,
  type State,
} from "./navigation";
import { manualClimbScale, referenceFallDuration } from "./mech-flight";

const clamp = (u: number) => Math.max(0, Math.min(1, u));
function ramp(a: number, b: number, t: number) {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}

// Siming uses a powered stage to reach the minimum clearance, then a
// speed-limited climb that brakes against the remaining cruise distance.
const launchClearance = 1.8;
const cruiseRise = 16;
const referenceRise = launchClearance + cruiseRise;
const launchAcceleration = 42;
const initialSpeedLimit = 21;
const launchSpeed = 22;
const launchDeceleration = 44;
const launchDuration =
  Math.sqrt((2 * launchClearance) / launchAcceleration) +
  cruiseRise / launchSpeed +
  launchSpeed / (2 * launchDeceleration);

export type AirPose = {
  phase: "launch" | "descent" | "touchdown";
  height: number;
  blend: number;
  canopy: number;
  flare: number;
  compression: number;
  launchClimb?: readonly number[];
  referenceLandingGap?: number;
  // Elapsed reference seconds at this point of the physical descent.
  referenceLandingTime?: number;
  referenceLandingDuration?: number;
  landingTimeRemaining?: number;
};

// Only enter after landOrFly has checked the column. Keep a fixed horizontal
// target. The reference altitude is above the campus datum, while the running
// track and elevated forecourts can be metres below or above that datum.
export function flightPath(st: State, target: State, initial?: AirPose, changfeng = false) {
  const up = target.flying;
  const poweredLaunch = up && changfeng;
  const floor = surface(st.x, st.z);
  const from = initial?.height ?? (st.flying ? airBase + st.altitude : floor);
  const baseBlend = initial?.blend ?? Number(st.flying);
  const gap = Math.max(0, from - floor);
  const cruiseClearance = airBase + cruiseAltitude - floor;
  // While automatic launch is still in progress, use the fraction that
  // cleared the floor. After hover, map altitude changes by the manual lift
  // rate used by the pilot, with both versions anchored at automatic cruise.
  const referenceLandingGap =
    changfeng && !up
      ? Math.max(
          0,
          initial?.phase === "launch" && cruiseClearance > 0
            ? (referenceRise * gap) / cruiseClearance
            : referenceRise + (gap - cruiseClearance) * manualClimbScale,
        )
      : undefined;
  // Use the gravity curve's contact time before the renderer samples the crossing.
  const referenceDuration =
    referenceLandingGap === undefined ? undefined : referenceFallDuration(referenceLandingGap);
  const duration = up
    ? poweredLaunch
      ? launchDuration
      : 1.38
    : Math.min(2.88, Math.max(0.42, Math.sqrt(gap) * 0.76), 2.05 + Math.sqrt(gap) * 0.085);
  const settle = up ? 0 : 0.44;
  const startPitch = st.pitch;
  let elapsed = 0,
    lastPitch = startPitch,
    height = from,
    launchRise = 0,
    launchVelocity = 0,
    lift = 0,
    done = false;
  function advance(dt: number, climb = 0): AirPose {
    elapsed = Math.min(duration + settle, elapsed + dt);
    const u = clamp(elapsed / duration);
    // The descending curve integrates 12u(1-u)², easing into the final flare.
    const fraction = up ? ramp(0.095, 1, u) : u * u * (6 + u * (-8 + 3 * u));
    if (up && climb) {
      const extra = Math.max(-8, Math.min(119, lift + climb * manualLiftSpeed * dt));
      if (poweredLaunch && extra > lift) {
        // The launch column was checked to the original target. Check the
        // whole extension at the same spacing as manual powered movement.
        const steps = Math.ceil((extra - lift) / 0.36);
        const start = lift;
        for (let i = 1; i <= steps; i++) {
          const sample = start + ((extra - start) * i) / steps;
          if (!allowed(st.x, st.z, target.altitude + sample)) break;
          lift = sample;
        }
      } else if (extra <= lift || allowed(st.x, st.z, target.altitude + extra)) lift = extra;
    }
    const to = up ? airBase + target.altitude + lift : floor;
    const destination = poweredLaunch ? Math.max(floor, to) : to;
    let launchClimb: number[] | undefined;
    if (poweredLaunch) {
      launchClimb = [];
      // Use the same substeps for progression and pilot pitch. A smaller
      // world needs less vertical travel for the same powered-flight phase.
      const scale = (destination - from) / referenceRise;
      for (let left = dt; left > 1e-8; ) {
        const step = Math.min(1 / 60, left);
        left -= step;
        if (launchRise < launchClearance) {
          launchVelocity = Math.min(initialSpeedLimit, launchVelocity + launchAcceleration * step);
        } else {
          launchVelocity = Math.min(
            launchSpeed,
            Math.sqrt(2 * launchDeceleration * (referenceRise - launchRise)),
          );
        }
        launchRise = Math.min(referenceRise, launchRise + launchVelocity * step);
        const next = launchRise === referenceRise ? destination : from + scale * launchRise;
        const offset = next - height;
        const move = Math.sign(offset) * Math.min(Math.abs(offset), launchSpeed * step);
        height = move === offset ? next : height + move;
        // Do not signal virtual thrust when the approved target or the
        // physical velocity limit prevented real vertical movement.
        launchClimb.push(climb || scale <= 0 ? move / step : move / (step * scale));
      }
    } else {
      height =
        u === 1
          ? destination
          : Math.min(
              Math.max(from, destination),
              Math.max(floor, from + (destination - from) * fraction),
            );
    }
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
    done = poweredLaunch
      ? launchRise === referenceRise && height === destination
      : elapsed >= duration + settle - 1e-8;
    return {
      phase: up ? "launch" : time < 0 ? "descent" : "touchdown",
      height,
      blend,
      canopy,
      flare,
      compression,
      launchClimb,
      referenceLandingGap,
      referenceLandingTime: referenceDuration === undefined ? undefined : u * referenceDuration,
      referenceLandingDuration: referenceDuration,
      landingTimeRemaining:
        referenceDuration === undefined ? undefined : Math.max(0, duration - elapsed),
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
