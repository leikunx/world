import { MathUtils } from "three";

// The pivot uses one short landing while the torso catches up to a
// sprint reversal. Its duration is shared with the foot contact solver.
const pivotDuration = 0.14;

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
  grade?: number;
  reversal?: number;
  pivotTime?: number;
  strideScale?: number;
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
  grade: 0,
  reversal: 0,
  pivotTime: 0,
  strideScale: 1,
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
export function heroGait({ interpolated = false } = {}) {
  const frame = { ...initial };
  let x = 0,
    z = 0,
    yaw = 0,
    valid = false;
  let ground: number | undefined;
  let settling = 0;
  let riseRate = 0;
  let reversalAt = Infinity;
  let reversalStrength = 0;
  let pivotPhase = 0;
  let strideOffset = 0;
  let pivotElapsed = Infinity;
  function reset() {
    valid = false;
    ground = undefined;
    settling = 0;
    riseRate = reversalStrength = 0;
    reversalAt = pivotElapsed = Infinity;
    strideOffset = 0;
    Object.assign(frame, initial);
  }
  function sample(p: { x: number; z: number; yaw: number }, dt: number, supportY?: number) {
    const dx = p.x - x,
      dz = p.z - z;
    const angle = Math.atan2(Math.sin(p.yaw - yaw), Math.cos(p.yaw - yaw));
    const rise = supportY !== undefined && ground !== undefined ? supportY - ground : 0;
    x = p.x;
    z = p.z;
    yaw = p.yaw;
    const distance = Math.hypot(dx, dz);
    // Jumping through the directory, switching rigs and tab resumption
    // establish a new support frame, never a burst of fictitious steps.
    if (!valid || dt > 0.2 || distance > Math.max(0.45, 13 * dt) || Math.abs(rise) > 0.72) {
      reset();
      ground = supportY;
      valid = true;
      return frame;
    }
    ground = supportY;
    if (dt <= 0) return frame;
    frame.dt = dt;
    const priorTravel = Math.hypot(frame.velocityX, frame.velocityZ);
    const measured = Math.min(11, distance / dt);
    const active = measured > 0.035;
    const previous = frame.speed;
    if (active && priorTravel > 1) {
      const opposition = -(dx * frame.velocityX + dz * frame.velocityZ) / (distance * priorTravel);
      if (opposition > 0.35 && previous > 6.5 && measured > 6.5) {
        // Sprint cuts push off the nearer foot. Re-time the next stride
        // over the turn so arms, landing pressure and legs stay in phase.
        pivotElapsed = 0;
        pivotPhase = ((frame.phase + 0.25) % 0.5) - 0.25;
      }
      const impulse =
        smoothstep(previous, 1.1, 5.5) *
        smoothstep(measured, 0.45, 2.2) *
        smoothstep(opposition, 0.3, 0.9);
      if (impulse > frame.reversal) {
        reversalStrength = impulse;
        reversalAt = 0;
      }
    }
    // Use a timed pulse so the first contact after a reversal has the same
    // weight at different render rates, even when speed never drops.
    reversalAt += dt;
    frame.reversal = Math.min(
      1,
      1.9 * reversalStrength * Math.exp(-6 * reversalAt) * (1 - Math.exp(-23 * reversalAt)),
    );
    frame.velocityX = dx / dt;
    frame.velocityZ = dz / dt;
    const speed = damp(previous, measured, measured > previous ? 32 : 40, dt);
    frame.speed = speed < 0.015 ? 0 : speed;
    frame.acceleration = damp(frame.acceleration, (speed - previous) / dt, 22, dt);
    frame.turn = damp(frame.turn, clamp(angle / (dt * 7), -1, 1), 22, dt);
    const jog = smoothstep(speed, 1.85, 3.85);
    frame.walk = 1 - jog;
    frame.sprint = smoothstep(speed, 4.75, 8.75);
    frame.jog = jog - frame.sprint;
    frame.cadence = strideCadence(speed);
    // The height comes from the resolved floor, including discretely sampled
    // treads. Filter rise before normalizing it against horizontal travel.
    riseRate = damp(riseRate, active ? rise / dt : 0, 9, dt);
    const grade = active ? clamp(riseRate / (0.45 * Math.max(speed, 0.65)), -1, 1) : 0;
    frame.grade = damp(frame.grade, grade, 17, dt);
    if (measured < 5) pivotElapsed = Infinity;
    if (active) {
      // A stopped walker can already be returning a shoe under the hip
      // while the run blend fades. Restart in the nearest double support,
      // halfway through the overlap between heel strike and toe-off.
      if (!interpolated && !priorTravel && previous < 0.16 && frame.phase > 0) {
        // When turning back, keep the leading leg as the pivot.
        const backward = dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw) < 0;
        const contact = 2 * frame.phase;
        frame.phase = (backward ? Math.floor(contact) : Math.round(contact)) / 2 + 0.06;
        strideOffset = 0;
      }
      // Distance, not an independent playback clock, carries the contacts
      // across the walk/jog and jog/sprint blends.
      const advance = (distance * strideCadence(measured)) / Math.max(measured, 0.25);
      const turn = clamp(pivotDuration - pivotElapsed, 0, dt) / pivotDuration;
      // Let both shoes touch down in the new heading. Recover the timing
      // difference through subsequent travel, never while standing still.
      const adjustment =
        pivotElapsed < 0.27
          ? pivotPhase * turn
          : -clamp(strideOffset, -0.15 * advance, 0.15 * advance);
      strideOffset += adjustment;
      frame.phase = (frame.phase + advance - adjustment) % 4096;
    }
    pivotElapsed += dt;
    frame.pivotTime = pivotElapsed <= pivotDuration ? pivotElapsed : 0;
    const moving = smoothstep(speed, 0.08, 0.85);
    frame.weight = damp(frame.weight, moving, active ? 28 : 13, dt);
    if (frame.weight < 0.002 && !active) frame.weight = 0;
    frame.launch = damp(frame.launch, smoothstep(frame.acceleration, 2, 22) * moving, 20, dt);
    const braking = Math.max(smoothstep(-frame.acceleration, 2, 22), 0.8 * frame.reversal);
    frame.brake = damp(frame.brake, braking, 16, dt);
    frame.strideScale =
      1 - Math.max(0.33 * frame.brake, 0.42 * frame.reversal, 0.23 * Math.abs(frame.grade));
    // A visitor's displayed position can move backwards before the turn
    // catches up. The first sideways displacement may be rounding noise,
    // so choose the pivot from the turn itself whenever it is available.
    if (interpolated && !settling && distance && frame.phase > 0) {
      const sin = Math.sin(p.yaw),
        cos = Math.cos(p.yaw);
      if (dx * sin - dz * cos < 0) {
        const plantRight = angle ? angle < 0 : dx * cos + dz * sin < 0;
        const rightPlanted = frame.phase % 1 >= 0.5;
        if (plantRight !== rightPlanted) frame.phase += plantRight ? 0.5 : -0.5;
      }
    }
    settling = distance || angle ? 0.7 : Math.max(0, settling - dt);
    // An interpolated walker can resume a whole packet ahead. Prepare
    // the free foot for toe-off before the last idle frame goes to sleep.
    if (interpolated && !settling && !frame.weight && frame.phase > 0)
      frame.phase = Math.floor(2 * frame.phase) / 2 + 0.12;
    const step = frame.phase % 0.5;
    const pressure = smoothstep(step, 0, 0.075) * (1 - smoothstep(step, 0.08, 0.24));
    frame.impact = active
      ? frame.weight * pressure * (0.16 + 0.34 * jog + 0.23 * frame.sprint)
      : damp(frame.impact, 0, 22, dt);
    frame.support = Math.sin(cycle * (frame.phase + 0.03 + 0.06 * frame.sprint)) * frame.weight;
    return frame;
  }
  return {
    reset,
    sample,
    get settling() {
      return settling > 0;
    },
  };
}
