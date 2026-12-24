import { eyeLevel, type Ground, type Point } from "./places";

// Same level and vertical speeds as Siming, in metres per second.
export const airspeed = (boost: boolean) => (boost ? 86 : 26);
export const climbRate = (boost: boolean) => (boost ? 60 : 17);
export const flareHeight = 4;

type Approach = Point & { floor: number };
type Roof = (x: number, z: number) => number;

export function landingGround(x: number, z: number, ground: Ground, roof: Roof) {
  const floor = ground(x, z);
  return floor !== null && roof(x, z) < floor + 2 ? floor : null;
}

// Over a building or water, find a nearby opening without crossing a higher
// roof. Missing tiles are solid until both their height and navigation arrive.
export function approachFrom(
  p: Point & { yaw: number },
  eye: number,
  ground: Ground,
  roof: Roof,
): Approach | undefined {
  const here = landingGround(p.x, p.z, ground, roof);
  if (here !== null) return { x: p.x, z: p.z, floor: here + eyeLevel };
  for (let r = 2; r <= 72; r += 2) {
    for (let i = 0; i < 24; i++) {
      const a = p.yaw + (Math.PI * i) / 12;
      const dx = Math.sin(a),
        dz = -Math.cos(a);
      const x = p.x + dx * r,
        z = p.z + dz * r;
      const h = landingGround(x, z, ground, roof);
      if (h === null) continue;
      let floor = h + 3.6;
      for (let d = 0; d <= r && floor <= eye; d += 0.25)
        floor = Math.max(floor, roof(p.x + dx * d, p.z + dz * d) + 2.4);
      if (floor <= eye) return { x, z, floor };
    }
  }
}

// A canopy descent owns the vertical motion. Never apply camera damping on
// top of the flare or count an obstacle's clearance plane as a touchdown.
export class Descent {
  open = 0;
  sink = 0;
  right = 0;
  forward = 0;
  moved = 0;
  landed = false;
  private approach?: Approach;

  constructor(
    p: Point,
    target: Approach,
    public eye: number,
    private ground: Ground,
    private roof: Roof,
    restored?: { open: number; sink: number },
  ) {
    if (target.x !== p.x || target.z !== p.z) this.approach = target;
    if (restored) {
      this.open = restored.open;
      this.sink = Math.min(restored.sink, Math.sqrt(0.81 + 8 * Math.max(0, eye - target.floor)));
    }
  }
  get guiding() {
    return !!this.approach;
  }

  advance(p: Point & { yaw: number }, dt: number, turn: number, push: number) {
    this.moved = 0;
    // Integrate short steps even when a frame stalls or the tab is throttled.
    const n = Math.ceil(dt * 120);
    for (let i = 0; i < n && !this.landed; i++) this.step(p, dt / n, turn, push);
  }

  private step(p: Point & { yaw: number }, dt: number, turn: number, push: number) {
    this.open = Math.min(1, this.open + dt / 0.58);
    const target = this.approach;
    let floor: number;
    if (target) {
      const dx = target.x - p.x,
        dz = target.z - p.z;
      const remaining = Math.hypot(dx, dz);
      const travel = Math.min(remaining, dt * 10);
      if (travel === remaining) {
        p.x = target.x;
        p.z = target.z;
        this.approach = undefined;
      } else {
        p.x += (dx * travel) / remaining;
        p.z += (dz * travel) / remaining;
      }
      this.moved += travel;
      floor = target.floor;
    } else {
      const h = this.ground(p.x, p.z)!;
      floor = h + eyeLevel;
      // Ease the brakes and lose steering authority in the final metre.
      const gain =
        (this.open * Math.min(1, Math.max(0, this.eye - floor))) /
        Math.max(1, Math.hypot(turn, push));
      const response = 1 - Math.exp(-8 * dt);
      this.right += (turn * gain - this.right) * response;
      this.forward += (push * gain - this.forward) * response;
      const sin = Math.sin(p.yaw),
        cos = Math.cos(p.yaw);
      const dx = dt * 6.8 * (cos * this.right + sin * this.forward);
      const dz = dt * 6.8 * (sin * this.right - cos * this.forward);
      if (dx || dz) {
        const next = landingGround(p.x + dx, p.z + dz, this.ground, this.roof);
        if (next !== null && Math.abs(next - h) <= 0.73 && next + eyeLevel <= this.eye) {
          p.x += dx;
          p.z += dz;
          this.moved += Math.hypot(dx, dz);
          floor = next + eyeLevel;
        }
      }
    }
    const gap = Math.max(0, this.eye - floor);
    // Gravity first tensions the lines. The v² stopping bound progressively
    // lowers sink speed to 0.9 m/s, even after a dive from maximum height.
    const limit = Math.min(
      36,
      5.4 + 0.3 * Math.max(0, gap - 10) + 9 * (1 - this.open),
      Math.sqrt(0.81 + 8 * gap),
    );
    const before = this.sink;
    this.sink += Math.max(-14 * dt, Math.min(9.81 * dt, limit - before));
    this.eye = Math.max(floor, this.eye - ((before + this.sink) * dt) / 2);
    if (this.eye === floor) {
      this.sink = 0;
      this.landed = !target;
    }
  }
}
