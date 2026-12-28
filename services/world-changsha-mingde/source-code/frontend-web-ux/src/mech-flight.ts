import type { Journey } from "@libraries/xmu-traveler/journey";
import { manualLiftSpeed } from "./navigation";

// Siming e1446075f, Game.fly, Game.steerCanopy and Game.tick.
// Movement keeps the Mingde speed limits and the collision-checked landing
// column. Only the pilot rotates, so looking around does not steer a hover.
export type FlightAxes = { forward: number; right: number; boost: boolean; lift?: number };
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const idle: FlightAxes = { forward: 0, right: 0, boost: false };
const fallGravity = 9.81;
const initialFallSpeed = 7.5;
const settlingTime = 0.6;
export const manualClimbScale = 17 / manualLiftSpeed;

export function referenceFallDuration(clearance: number) {
  return (
    (2 * clearance) /
    (initialFallSpeed + Math.sqrt(initialFallSpeed ** 2 + 2 * fallGravity * clearance))
  );
}

function referenceFallGap(initial: number, time: number) {
  return initial - time * (initialFallSpeed + 0.5 * fallGravity * time);
}

function brakeAt(time: number) {
  const t = Math.min(1, time / 0.9);
  return t * t * (3 - 2 * t);
}

function levelingDistance(speed: number) {
  return Math.max(3, speed * settlingTime + 0.5 * fallGravity * settlingTime ** 2);
}

export function flightAttitude() {
  const attitude: NonNullable<Journey["flight"]> = {
    tilt: 0,
    falling: false,
    clearance: Infinity,
    throttle: 0,
  };
  let previousHeight: number | undefined;
  let fallTime = 0,
    referenceTime = 0,
    referenceForward = 0,
    landingFlare = 0,
    right = 0,
    forward = 0,
    boosted = false;
  function reset(height?: number) {
    previousHeight = height;
    right = forward = fallTime = landingFlare = attitude.tilt = attitude.throttle = 0;
    referenceTime = referenceForward = 0;
    attitude.falling = boosted = false;
    attitude.clearance = Infinity;
  }
  function advance(
    dt: number,
    yaw: number,
    view: number,
    height: number,
    speed: number,
    axes: FlightAxes = idle,
    falling = false,
    clearance = Infinity,
    flare = 0,
    launchClimb?: readonly number[],
    referenceLandingGap?: number,
    referenceLandingTime?: number,
  ) {
    const length = Math.hypot(axes.right, axes.forward);
    const climb = dt > 0 && previousHeight !== undefined ? (height - previousHeight) / dt : 0;
    previousHeight = height;
    // Steering samples the clearance before the vertical step, while pitch
    // follows it afterwards. Interpolate between rendered altitude samples.
    const start = falling ? Math.max(0, clearance - climb * dt) : Infinity;
    attitude.falling = falling;
    attitude.clearance = clearance;
    boosted = !falling && axes.boost && length > 0.1;
    if (falling || length > 0) {
      const target = falling ? view : view + Math.atan2(axes.right, axes.forward);
      const d = target - yaw;
      yaw += Math.atan2(Math.sin(d), Math.cos(d)) * ease(falling ? 4 : 9, dt);
    }
    const startFlare = landingFlare;
    if (falling) landingFlare = Math.max(landingFlare, flare);
    else fallTime = landingFlare = right = forward = referenceTime = referenceForward = 0;
    const referencePitch =
      falling && referenceLandingGap !== undefined && referenceLandingTime !== undefined;
    const gain = length > 0.08 ? clamp((length - 0.08) / 0.92) / length : 0;
    const steerRate = gain ? 7.5 : 11;
    // Manual vertical flight is limited to 15 m/s here. Convert only the
    // part that actually cleared the terrain; zero movement levels the nose.
    // A powered transition can supply the reference speed for each step.
    const pitchSpeed =
      axes.lift && !falling
        ? climb * (axes.boost ? 60 / manualLiftSpeed : manualClimbScale)
        : climb;
    // Siming adds slight forward drift during a vertical climb. Show
    // the same thrust without moving the approved landing column.
    const jetSpeed =
      axes.lift && !length
        ? Math.min(2.6, 0.11 * Math.abs(pitchSpeed))
        : clamp(speed / (axes.boost ? 35.15 : 19)) * (axes.boost ? 86 : 26);
    attitude.throttle = falling ? 0 : jetSpeed / 86;
    // Match Siming's fixed upper step when the renderer skips a frame.
    for (let left = dt, tick = 0; left > 1e-8; tick++) {
      const step = Math.min(1 / 60, left);
      const gap = start + climb * (dt - left);
      left -= step;
      let target = 0.21 * Math.tanh((launchClimb?.[tick] ?? pitchSpeed) / 15);
      if (falling) {
        fallTime += step;
        const brake = brakeAt(fallTime);
        const authority = brake * clamp((gap - 0.45) / 2.65);
        const response = ease(steerRate, step);
        right += (axes.right * gain * authority - right) * response;
        forward += (axes.forward * gain * authority - forward) * response;
        if (referencePitch) continue;
        // Siming's fall speed and its clearance come from one gravity curve.
        const fallSpeed = initialFallSpeed + fallGravity * fallTime;
        const settlingDistance = levelingDistance(fallSpeed);
        const nextGap = gap + climb * step;
        const leveling = startFlare + (landingFlare - startFlare) * (1 - left / dt);
        let pitchAuthority;
        if (referenceLandingGap === undefined) {
          pitchAuthority = clamp(nextGap / settlingDistance - leveling);
        } else {
          const referenceGap = referenceFallGap(referenceLandingGap, fallTime);
          // The reference advances with the original inputs. Also respect
          // the clearance and leveling needed by the local landing path.
          const localSettlingDistance = levelingDistance(-climb);
          pitchAuthority = clamp(
            Math.min(referenceGap / settlingDistance, nextGap / localSettlingDistance - leveling),
          );
        }
        target = (-0.085 * brake - 0.21 * forward) * pitchAuthority;
      }
      attitude.tilt += (target - attitude.tilt) * ease(6.5, step);
    }
    if (referencePitch) {
      if (referenceLandingTime < referenceTime) referenceTime = referenceForward = 0;
      // Advance the reference harness with the stick sampled on this frame.
      // The local bank and yaw above still respond to physical clearance and time.
      for (let left = referenceLandingTime - referenceTime; left > 1e-8; ) {
        const step = Math.min(1 / 60, left);
        left -= step;
        const startGap = referenceFallGap(referenceLandingGap, referenceTime);
        referenceTime += step;
        const brake = brakeAt(referenceTime);
        const steer = brake * clamp((startGap - 0.45) / 2.65);
        referenceForward +=
          (axes.forward * gain * steer - referenceForward) * ease(steerRate, step);
        const fallSpeed = initialFallSpeed + fallGravity * referenceTime;
        const settlingDistance = levelingDistance(fallSpeed);
        const referenceGap = referenceFallGap(referenceLandingGap, referenceTime);
        const target =
          (-0.085 * brake - 0.21 * referenceForward) * clamp(referenceGap / settlingDistance);
        attitude.tilt += (target - attitude.tilt) * ease(6.5, step);
      }
    }
    return yaw;
  }
  return {
    reset,
    advance,
    attitude,
    get boosted() {
      return boosted;
    },
    get right() {
      return right;
    },
    get forward() {
      return forward;
    },
    get settling() {
      return Math.abs(attitude.tilt) > 0.0005;
    },
  };
}
