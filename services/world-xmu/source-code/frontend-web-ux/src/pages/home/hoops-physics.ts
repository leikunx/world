import { map, span } from "./geography";
import { frameAt } from "./lot-kit";
import { courtAxis } from "./yanwu-plan";

export type BallPoint = { x: number; y: number; z: number };
export type HoopsState = "ready" | "held" | "flying" | "resting" | "out";
export type HoopsEvents = {
  rim: boolean;
  board: boolean;
  bounce: boolean;
  made: boolean;
  rested: boolean;
  out: boolean;
};

export const ballRadius = 0.12;
export const ballGravity = 9.81;
export const pickupRange = 1.25;
const rimRadius = 0.236;
const rimTube = 0.018;
export const hoopClearance = rimRadius - rimTube - ballRadius;
const floor = 5;
const tick = 1 / 240;
const edgeSlope = 0.045;
const edgeUp = Math.sqrt(1 - edgeSlope ** 2);
const courtId = 1116456174;
const court = span(map.fields.find(([id]) => id === courtId)![1]);
const at = frameAt(court.x, court.z, courtAxis);
const cross = { x: Math.cos(courtAxis), z: -Math.sin(courtAxis) };
const inward = { x: Math.sin(courtAxis), z: Math.cos(courtAxis) };
// Include the narrow approach aisle used by the existing walk destination.
const bounds = { halfWidth: 8.7, end: -15.1, center: 3, entranceV: -5, entranceEast: 9.45 };
function point(u: number, v: number, y: number): BallPoint {
  const [x, z] = at(u, v);
  return { x, y, z };
}

// The published walk arrival faces this end of the existing center court.
export const yanwuHoop = {
  rim: point(0, -12.425, floor + 3.073),
  board: point(0, -12.8, floor + 3.52),
  spot: point(0, -8.025, floor),
  pickup: point(4, -4.3, floor + ballRadius),
  floor,
  bounds,
  inside(x: number, z: number) {
    const dx = x - court.x,
      dz = z - court.z;
    const u = dx * cross.x + dz * cross.z;
    const v = dx * inward.x + dz * inward.z;
    const east = v >= bounds.entranceV ? bounds.entranceEast : bounds.halfWidth;
    return u >= -bounds.halfWidth && u <= east && v >= bounds.end && v <= bounds.center;
  },
};
export type Hoop = typeof yanwuHoop;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function shotVelocity(yaw: number, pitch: number, power: number): BallPoint {
  const speed = 5.5 + 7.5 * clamp(power, 0, 1);
  const elevation = clamp(0.8 - 0.39 * pitch, 0.22, 1.29);
  const across = speed * Math.cos(elevation);
  return { x: Math.sin(yaw) * across, y: Math.sin(elevation) * speed, z: -Math.cos(yaw) * across };
}

const noEvents: Readonly<HoopsEvents> = {
  rim: false,
  board: false,
  bounce: false,
  made: false,
  rested: false,
  out: false,
};

export function createHoopsBallPhysics(hoop: Hoop = yanwuHoop) {
  const position = { ...hoop.pickup };
  const velocity = { x: 0, y: 0, z: 0 };
  const rotation = { x: 0, y: 0, z: 0 };
  let state: HoopsState = "ready";
  let made = false;
  let remaining = 0;

  function place(at: BallPoint = hoop.pickup) {
    Object.assign(position, at);
    velocity.x = velocity.y = velocity.z = rotation.x = rotation.y = rotation.z = 0;
    state = "ready";
    made = false;
    remaining = 0;
  }

  function pickup(x: number, z: number) {
    if (state !== "ready" && state !== "resting") return false;
    if (!(Math.hypot(position.x - x, position.z - z) <= pickupRange)) return false;
    state = "held";
    return true;
  }

  function throwBall(origin: BallPoint, impulse: BallPoint) {
    if (state !== "held" || !hoop.inside(origin.x, origin.z)) return false;
    const speed = Math.hypot(impulse.x, impulse.y, impulse.z);
    if (!Number.isFinite(speed) || !Number.isFinite(origin.y) || speed < 0.01) return false;
    // Keep the largest permitted displacement per step below a ball radius.
    const scale = Math.min(1, 18 / speed);
    Object.assign(position, origin);
    velocity.x = impulse.x * scale;
    velocity.y = impulse.y * scale;
    velocity.z = impulse.z * scale;
    state = "flying";
    made = false;
    remaining = 0;
    return true;
  }

  function contact(x: number, y: number, z: number, overlap: number, bounce: number) {
    position.x += x * overlap;
    position.y += y * overlap;
    position.z += z * overlap;
    const normalSpeed = velocity.x * x + velocity.y * y + velocity.z * z;
    if (normalSpeed >= 0) return false;
    const impulse = (1 + bounce) * normalSpeed;
    velocity.x -= impulse * x;
    velocity.y -= impulse * y;
    velocity.z -= impulse * z;
    return true;
  }

  function hitBoard() {
    const x = position.x - hoop.board.x,
      y = position.y - hoop.board.y,
      z = position.z - hoop.board.z;
    const u = x * cross.x + z * cross.z;
    const v = x * inward.x + z * inward.z;
    const du = u - clamp(u, -0.9, 0.9),
      dy = y - clamp(y, -0.525, 0.525),
      dv = v - clamp(v, -0.031, 0.031);
    const distance = Math.hypot(du, dy, dv);
    if (distance >= ballRadius) return false;
    if (distance < 1e-8) {
      const side = v < 0 ? -1 : 1;
      return contact(side * inward.x, 0, side * inward.z, ballRadius + 0.031 - Math.abs(v), 0.67);
    }
    // Release a perfectly centered ball from the narrow top edge.
    if (du === 0 && dv === 0 && dy > 0)
      return contact(
        inward.x * edgeSlope,
        edgeUp,
        inward.z * edgeSlope,
        ballRadius - distance,
        0.67,
      );
    return contact(
      (du * cross.x + dv * inward.x) / distance,
      dy / distance,
      (du * cross.z + dv * inward.z) / distance,
      ballRadius - distance,
      0.67,
    );
  }

  function hitRim() {
    const x = position.x - hoop.rim.x,
      y = position.y - hoop.rim.y,
      z = position.z - hoop.rim.z;
    const radial = Math.hypot(x, z);
    const distance = Math.hypot(radial - rimRadius, y);
    const radius = ballRadius + rimTube;
    if (distance >= radius || radial < 1e-8) return false;
    if (distance < 1e-8) return contact(0, velocity.y > 0 ? -1 : 1, 0, radius, 0.56);
    // The crown is an unstable balancing point. Give an exact vertical hit
    // a small outward normal so the ball can fall off and be recovered.
    if (Math.abs(radial - rimRadius) < 1e-6 && y > 0)
      return contact(
        (x * edgeSlope) / radial,
        edgeUp,
        (z * edgeSlope) / radial,
        radius - distance,
        0.56,
      );
    const projection = (radial - rimRadius) / (radial * distance);
    return contact(x * projection, y / distance, z * projection, radius - distance, 0.56);
  }

  function step(dt: number): Readonly<HoopsEvents> {
    if (state !== "flying" || !Number.isFinite(dt) || dt <= 0) return noEvents;
    const events = { ...noEvents };
    remaining += Math.min(dt, 0.15);
    while (state === "flying" && remaining + 1e-9 >= tick) {
      remaining -= tick;
      const oldX = position.x,
        oldY = position.y,
        oldZ = position.z;
      position.x += velocity.x * tick;
      position.y += velocity.y * tick - 0.5 * ballGravity * tick * tick;
      position.z += velocity.z * tick;
      velocity.y -= ballGravity * tick;
      if (!hoop.inside(position.x, position.z)) {
        events.out = true;
        state = "out";
        break;
      }
      if (hitBoard()) events.board = true;
      if (hitRim()) events.rim = true;
      if (!made && velocity.y < 0 && oldY > hoop.rim.y && position.y <= hoop.rim.y) {
        const t = (oldY - hoop.rim.y) / (oldY - position.y);
        const x = oldX + (position.x - oldX) * t;
        const z = oldZ + (position.z - oldZ) * t;
        if (Math.hypot(x - hoop.rim.x, z - hoop.rim.z) <= hoopClearance) {
          made = events.made = true;
          // The net pulls the ball down beneath the hoop before it drops.
          velocity.x *= 0.34;
          velocity.z *= 0.34;
        }
      }
      let rolling = false;
      if (position.y <= hoop.floor + ballRadius) {
        position.y = hoop.floor + ballRadius;
        if (velocity.y < -0.72) {
          velocity.y *= -0.62;
          velocity.x *= 0.78;
          velocity.z *= 0.78;
          events.bounce = true;
        } else {
          velocity.y = 0;
          const speed = Math.hypot(velocity.x, velocity.z);
          if (speed < 0.075) {
            velocity.x = velocity.z = 0;
            events.rested = true;
            state = "resting";
          } else {
            const friction = Math.max(0, 1 - (2.7 * tick) / speed);
            velocity.x *= friction;
            velocity.z *= friction;
          }
          rolling = true;
        }
      }
      const spin = rolling ? 1 / ballRadius : -0.67;
      rotation.x += (position.z - oldZ) * spin;
      rotation.z -= (position.x - oldX) * spin;
    }
    return events;
  }
  return {
    position,
    velocity,
    rotation,
    floor: hoop.floor,
    get state() {
      return state;
    },
    get made() {
      return made;
    },
    pickup,
    place,
    throwBall,
    step,
  };
}
