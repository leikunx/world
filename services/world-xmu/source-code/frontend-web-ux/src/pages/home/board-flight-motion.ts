export type BoardFlightState = Readonly<{
  vx: number;
  vz: number;
  bank: number;
  compression: number;
  drive: number;
}>;

const cruise = 26;
const boostScale = 86 / cruise;
const accelerate = 86;
const reverseBrake = 104;
const releaseBrake = 128;

function signedAngle(to: number, from: number, lateral: number) {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return lateral && Math.abs(delta) > Math.PI - 0.09 ? Math.sign(lateral) * Math.abs(delta) : delta;
}

function ease(value: number, target: number, dt: number, rate: number) {
  const next = value + (target - value) * -Math.expm1(-dt * rate);
  return !target && Math.abs(next) < 0.008 ? 0 : next;
}

export class BoardFlightMotion implements BoardFlightState {
  vx = 0;
  vz = 0;
  bank = 0;
  compression = 0;
  drive = 0;
  dx = 0;
  dz = 0;
  private motionX = 0;
  private motionZ = 0;
  private before = 0;

  get settling() {
    return this.bank !== 0 || this.compression !== 0 || this.drive !== 0;
  }

  reset() {
    this.vx = this.vz = this.dx = this.dz = this.motionX = this.motionZ = this.before = 0;
    this.bank = this.compression = this.drive = 0;
  }

  private moveTo(x: number, z: number, dt: number, rate: number) {
    const dvx = x - this.motionX,
      dvz = z - this.motionZ;
    const needed = Math.hypot(dvx, dvz) / rate;
    const duration = Math.min(dt, needed);
    const fraction = duration < needed ? duration / needed : 1;
    const vx = fraction === 1 ? x : this.motionX + dvx * fraction;
    const vz = fraction === 1 ? z : this.motionZ + dvz * fraction;
    this.dx += ((this.motionX + vx) * duration) / 2 + vx * (dt - duration);
    this.dz += ((this.motionZ + vz) * duration) / 2 + vz * (dt - duration);
    this.motionX = vx;
    this.motionZ = vz;
  }

  advance(dt: number, heading: number, requested: number) {
    this.dx = this.dz = 0;
    this.before = Math.hypot(this.motionX, this.motionZ);
    if (dt <= 0) return;
    const x = Math.sin(heading) * requested;
    const z = -Math.cos(heading) * requested;
    const scale = Math.max(this.before, requested) > cruise + 1e-6 ? boostScale : 1;
    if (this.motionX * x + this.motionZ * z < -0.3 * this.before * requested) {
      // Use the remaining interval for the new heading after braking to a stop.
      const rate = reverseBrake * scale;
      const stop = Math.min(dt, this.before / rate);
      this.moveTo(0, 0, stop, rate);
      if (dt > stop) this.moveTo(x, z, dt - stop, accelerate * scale);
    } else {
      this.moveTo(x, z, dt, (requested ? accelerate : releaseBrake) * scale);
    }
  }

  finish(
    dt: number,
    dx: number,
    dz: number,
    yaw: number,
    heading: number,
    lateral: number,
    requested: number,
  ) {
    if (dt <= 0) return yaw;
    // Retire momentum only on axes clipped by a border or a collision.
    if (Math.abs(this.dx - dx) > 1e-6) this.motionX = 0;
    if (Math.abs(this.dz - dz) > 1e-6) this.motionZ = 0;
    this.vx = dx / Math.max(dt, 1e-6);
    this.vz = dz / Math.max(dt, 1e-6);
    const speed = Math.hypot(this.motionX, this.motionZ);
    const intendedTurn = requested ? signedAngle(heading, yaw, lateral) : 0;
    const steer = Math.sin(intendedTurn * 0.5) * Math.min(1, requested / cruise);
    const speedChange = (speed - this.before) / dt;
    this.bank = ease(this.bank, steer, dt, 12);
    this.compression = ease(
      this.compression,
      Math.min(1, Math.max(0, -speedChange) / reverseBrake + Math.abs(steer) * 0.18),
      dt,
      speedChange < 0 ? 18 : 9,
    );
    this.drive = ease(this.drive, Math.min(1, Math.max(0, speedChange) / accelerate), dt, 14);
    // Face the actual run while carrying speed. Near the zero crossing,
    // let the rider rotate into the new heading before pushing off.
    const facing =
      requested && speed < 9
        ? heading
        : speed >= 0.1
          ? Math.atan2(this.motionX, -this.motionZ)
          : yaw;
    const turn = signedAngle(facing, yaw, lateral);
    return yaw + Math.sign(turn) * Math.min(11 * dt, Math.abs(turn) * -Math.expm1(-11 * dt));
  }
}
