import type { Journey } from "@libraries/xmu-traveler/journey";

// Siming e1446075f, Game.fly, Game.steerCanopy and Game.tick.
// Movement keeps the Mingde speed limits and the collision-checked landing
// column. Only the pilot rotates, so looking around does not steer a hover.
export type FlightAxes = { forward: number; right: number; boost: boolean; lift?: number };
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const idle: FlightAxes = { forward: 0, right: 0, boost: false };

export function flightAttitude() {
  const attitude: NonNullable<Journey["flight"]> = {
    tilt: 0,
    falling: false,
    clearance: Infinity,
    throttle: 0,
  };
  let previousHeight: number | undefined;
  let elapsed = 0,
    right = 0,
    forward = 0,
    boosted = false;
  function reset(height?: number) {
    previousHeight = height;
    right = forward = elapsed = attitude.tilt = attitude.throttle = 0;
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
    if (!falling) elapsed = right = forward = 0;
    // Manual vertical flight is limited to 15 m/s here. Convert only the
    // part that actually cleared the terrain; zero movement levels the nose.
    // Launch and braking already supply a physical trajectory.
    const pitchSpeed = axes.lift && !falling ? climb * ((axes.boost ? 60 : 17) / 15) : climb;
    // Siming adds slight forward drift during a vertical climb. Show
    // the same thrust without moving the approved landing column.
    const jetSpeed =
      axes.lift && !length
        ? Math.min(2.6, 0.11 * Math.abs(pitchSpeed))
        : clamp(speed / (axes.boost ? 35.15 : 19)) * (axes.boost ? 86 : 26);
    attitude.throttle = falling ? 0 : jetSpeed / 86;
    // Match Siming's fixed upper step when the renderer skips a frame.
    for (let left = dt; left > 1e-8; ) {
      const step = Math.min(1 / 60, left);
      const gap = start + climb * (dt - left);
      left -= step;
      let target = 0.21 * Math.tanh(pitchSpeed / 15);
      if (falling) {
        elapsed = Math.min(0.9, elapsed + step);
        const t = elapsed / 0.9,
          brake = t * t * (3 - 2 * t);
        const gain = length > 0.08 ? clamp((length - 0.08) / 0.92) / length : 0;
        const authority = brake * clamp((gap - 0.45) / 2.65);
        const response = ease(gain ? 7.5 : 11, step);
        right += (axes.right * gain * authority - right) * response;
        forward += (axes.forward * gain * authority - forward) * response;
        target = (-0.085 * brake - 0.21 * forward) * Math.min(1, (gap + climb * step) / 3);
      }
      attitude.tilt += (target - attitude.tilt) * ease(6.5, step);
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
