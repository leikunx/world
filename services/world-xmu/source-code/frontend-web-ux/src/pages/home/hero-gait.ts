import { MathUtils } from "three";

export type HeroGait = {
  dt: number;
  phase: number;
  cadence: number;
  speed: number;
  velocityX: number;
  velocityZ: number;
  acceleration: number;
  brake: number;
  launch: number;
  impact: number;
  turn: number;
  weight: number;
  support: number;
  walk: number;
  jog: number;
  sprint: number;
};

const { clamp, damp, smoothstep } = MathUtils;
const cycle = 2 * Math.PI;
const initial = {
  dt: 0,
  phase: 0,
  cadence: 0,
  speed: 0,
  velocityX: 0,
  velocityZ: 0,
  acceleration: 0,
  brake: 0,
  launch: 0,
  impact: 0,
  turn: 0,
  weight: 0,
  support: 0,
  walk: 1,
  jog: 0,
  sprint: 0,
};

// Full strides per second. The slowest stick input shortens the stride,
// while running spends more of the same cycle airborne.
export function strideCadence(speed: number) {
  if (speed < 1.5) return 1.05 * Math.sqrt(speed / 1.5);
  if (speed < 4.35) return 1.05 + (speed - 1.5) / 3;
  return Math.min(2.78, 2 + (speed - 4.35) * 0.115);
}

// Read the resolved player position once per rendered frame. A collision,
// a turn or a short slide advances only the distance the player travelled.
// Phase zero denotes left heel strike, half a cycle denotes right strike.
export function heroGait() {
  const frame: HeroGait = { ...initial };
  let x = 0,
    z = 0,
    yaw = 0,
    valid = false;
  function reset() {
    valid = false;
    Object.assign(frame, initial);
  }
  function sample(p: { x: number; z: number; yaw: number }, dt: number) {
    const dx = p.x - x,
      dz = p.z - z;
    const angle = Math.atan2(Math.sin(p.yaw - yaw), Math.cos(p.yaw - yaw));
    x = p.x;
    z = p.z;
    yaw = p.yaw;
    const distance = Math.hypot(dx, dz);
    // Jumping through the directory, switching rigs and tab resumption
    // establish a new support frame, never a burst of fictitious steps.
    if (!valid || dt > 0.2 || distance > Math.max(0.45, 13 * dt)) {
      reset();
      valid = true;
      return frame;
    }
    if (dt <= 0) return frame;
    frame.dt = dt;
    frame.velocityX = dx / dt;
    frame.velocityZ = dz / dt;
    const measured = Math.min(11, distance / dt);
    const previous = frame.speed;
    const speed = damp(previous, measured, measured > previous ? 32 : 40, dt);
    frame.speed = speed < 0.015 ? 0 : speed;
    frame.acceleration = damp(frame.acceleration, (speed - previous) / dt, 22, dt);
    frame.turn = damp(frame.turn, clamp(angle / (dt * 7), -1, 1), 22, dt);
    const jog = smoothstep(speed, 1.85, 3.85);
    frame.walk = 1 - jog;
    frame.sprint = smoothstep(speed, 4.75, 8.75);
    frame.jog = jog - frame.sprint;
    frame.cadence = strideCadence(speed);
    const active = measured > 0.035;
    if (active) {
      // Distance, not an independent playback clock, carries the contacts
      // across the walk/jog and jog/sprint blends.
      const advance = (distance * strideCadence(measured)) / Math.max(measured, 0.25);
      frame.phase = (frame.phase + advance) % 4096;
    }
    const moving = smoothstep(speed, 0.08, 0.85);
    frame.weight = damp(frame.weight, moving, active ? 28 : 13, dt);
    if (frame.weight < 0.002 && !active) frame.weight = 0;
    frame.launch = damp(frame.launch, smoothstep(frame.acceleration, 2, 22) * moving, 20, dt);
    frame.brake = damp(frame.brake, smoothstep(-frame.acceleration, 2, 22), 16, dt);
    const step = frame.phase % 0.5;
    const pressure = smoothstep(step, 0, 0.075) * (1 - smoothstep(step, 0.08, 0.24));
    frame.impact = frame.weight * pressure * (0.16 + 0.34 * jog + 0.23 * frame.sprint);
    frame.support = Math.sin(cycle * (frame.phase + 0.03 + 0.06 * frame.sprint)) * frame.weight;
    return frame;
  }
  return { reset, sample };
}
