// Car acceleration, resistance and steering adapted from SJTU-Minhang web/app.js
// by xiaoxiaowilliamwang and contributors (MIT). See not-code/resources/LICENSE.
import type { Pose, Saved } from "./places";
type Sample = (x: number, y: number) => number;
const { sin, cos, abs, hypot } = Math;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const toward = (v: number, t: number, by: number) => v + clamp(t - v, -by, by);
// Keep a stationary heading bit-exact across redraws (including skin
// changes). Repeated sin/cos round trips drift slightly in WebKit.
export const angle = (v: number) => (abs(v) <= Math.PI ? v : Math.atan2(sin(v), cos(v)));
export function valid(x: number, y: number) {
  return x > -1140 && x < 1500 && y > -740 && y < 1270;
}
export function clearance(floor: Sample, x: number, y: number, yaw: number) {
  const z = floor(x, y);
  if (z < 0) return -1;
  const s = sin(yaw),
    c = cos(yaw);
  for (const v of [-1.96, -1, 0, 1, 1.96])
    for (const u of [-0.85, 0, 0.85]) {
      const h = floor(x + u * c + v * s, y - u * s + v * c);
      if (h < 0 || Math.abs(h - z) > 0.35) return -1;
    }
  return z;
}
export function safePlace(floor: Sample, pose: Pose, car: boolean, max = 50) {
  const { x, y, yaw } = pose;
  const safe = (a: number, b: number) =>
    valid(a, b) && (car ? clearance(floor, a, b, yaw) : floor(a, b)) >= 0;
  if (safe(x, y)) return { x, y };
  for (let r = 0.75; r < max; r += 0.75) {
    const steps = Math.min(92, Math.ceil(r * 8));
    for (let k = 0; k < steps; k++) {
      const a = yaw + Math.PI * (0.5 + (2 * k) / steps);
      const u = x + sin(a) * r,
        v = y + cos(a) * r;
      if (safe(u, v)) return { x: u, y: v };
    }
  }
}
export interface Input {
  forward: number;
  right: number;
  rise: number;
  fast: boolean;
  brake: boolean;
  turn: number;
}
export function motion(p: Saved, ground: Sample, deferLanding = false) {
  let speed = 0,
    steer = 0,
    wait = 0,
    vertical = 0,
    jump = 0;
  let feet = 0,
    lift = 0,
    heading = p.yaw,
    pace = 0,
    step = 0,
    blocked = false,
    glide = 0;
  let touchdown = false;
  function reset() {
    speed = steer = wait = vertical = jump = pace = step = lift = glide = 0;
    feet = Math.max(0, ground(p.x, p.y));
    heading = p.yaw;
    touchdown = blocked = false;
  }
  function stop() {
    speed = steer = wait = step = 0;
  }
  function takeoff() {
    reset();
    p.mode = "fly";
    lift = 56;
    p.altitude = Math.max(2.1, feet + 1.68);
    p.pitch = -0.34;
  }
  function land() {
    const a = safePlace(ground, p, false, 90);
    if (!a) return false;
    Object.assign(p, a);
    lift = 0;
    touchdown = true;
    return true;
  }
  function car(dt: number, u: number, w: number, brake: boolean, run: boolean) {
    const prev = speed,
      throttle = clamp(u, -1, 1);
    const stopping = brake || prev * throttle < 0;
    const drag = (prev < 0 ? 0.045 : 0.0042) * prev * prev;
    if (stopping) {
      speed = toward(prev, 0, dt * ((brake ? 10.5 : 6.2) + drag));
      if (!speed && throttle < 0) wait = 0.24;
    } else if (throttle < 0 && wait > 0) wait -= dt;
    else {
      wait = 0;
      const traction = throttle < 0 ? 2.9 : run ? 5.6 : 3.2;
      speed = toward(prev, 0, dt * ((throttle ? 0.17 : 1.5) + drag)) + dt * throttle * traction;
    }
    const maxSteer = 0.61 / (1 + 0.012 * speed * speed);
    steer = toward(steer, clamp(w, -1, 1) * maxSteer, dt * (w ? 1.92 : 2.45));
    const travel = dt * (speed + prev) * 0.5,
      n = Math.ceil(abs(travel) / 0.16);
    const slip = Math.atan(0.5 * Math.tan(steer));
    for (let i = 0; i < n; i++) {
      const ds = travel / n,
        da = (ds * 2 * sin(slip)) / 2.727,
        h = p.yaw + slip + da * 0.5;
      const x = p.x + ds * sin(h),
        y = p.y + ds * cos(h),
        yaw = angle(p.yaw + da);
      if (!valid(x, y) || clearance(ground, x, y, yaw) < 0) {
        speed = 0;
        blocked = true;
        break;
      }
      Object.assign(p, { x, y, yaw });
      step += ds;
    }
    heading = p.yaw;
  }
  function walk(dt: number, input: Input) {
    const { forward, right, fast } = input;
    const riding = p.mode === "bike";
    let u = forward,
      w = right;
    let dir = p.yaw;
    if (riding) {
      steer = toward(steer, 0.46 * w, dt * 2);
      p.yaw = angle(p.yaw + dt * w * (speed < -0.25 ? -1 : 1) * 1.53);
      dir = p.yaw;
      w = 0;
    } else steer = 0;
    const length = hypot(u, w);
    if (length > 0.02) dir += Math.atan2(w, u);
    const target =
      Math.min(length, 1) *
      (riding ? (fast ? 10 : 6.9) : fast ? 5.9 : 2.95) *
      (u < 0 ? (riding ? 0.36 : 0.68) : 1);
    speed = toward(speed, input.brake ? 0 : target, dt * (riding ? (input.brake ? 20 : 8) : 32));
    if (speed < 0.01 || length < 0.01) {
      speed = 0;
      heading = p.yaw;
      return;
    }
    heading = dir;
    let travel = speed * dt;
    while (travel > 1e-7) {
      const d = Math.min(0.135, travel),
        x = p.x + d * sin(dir),
        y = p.y + d * cos(dir);
      const check = (a: number, b: number) => {
        if (!valid(a, b)) return false;
        const z = ground(a, b);
        if (z < 0 || z - feet > Math.max(0.55, jump + 0.39)) return false;
        if (riding) {
          const nx = 0.14 * cos(dir),
            ny = 0.14 * sin(dir);
          if (ground(a + nx, b - ny) < 0 || ground(a - nx, b + ny) < 0) return false;
        }
        step += (u < 0 && riding ? -1 : 1) * hypot(a - p.x, b - p.y);
        p.x = a;
        p.y = b;
        return true;
      };
      const dx = abs(x - p.x) > 0.0015,
        dy = abs(y - p.y) > 0.0015;
      if (!check(x, y) && !(dx && check(x, p.y)) && !(dy && check(p.x, y))) {
        blocked = true;
        speed = 0;
        break;
      }
      travel -= d;
    }
  }
  function advance(dt: number, input: Input) {
    const { forward, right, fast, brake, rise, turn } = input;
    step = 0;
    blocked = false;
    if (p.mode !== "car") p.yaw = angle(p.yaw + turn * dt * 1.8);
    if (p.mode === "fly") {
      if (touchdown) {
        const z = ground(p.x, p.y);
        if (z < 0) {
          touchdown = false;
          return false;
        }
        p.altitude = toward(p.altitude, z + 1.68, dt * Math.max(6, Math.min(128, p.altitude * 3)));
        p.pitch = toward(p.pitch, 0.03, dt * 0.45);
        if (p.altitude <= z + 1.7) {
          p.mode = "walk";
          p.pitch = 0.035;
          p.altitude = 0;
          reset();
          return true;
        }
      } else {
        if (rise) lift = 0;
        if (lift > 0) {
          p.altitude = toward(p.altitude, lift, dt * clamp((lift - p.altitude) * 4, 10, 55));
          if (p.altitude === lift) lift = 0;
        }
        const l = Math.max(1, hypot(forward, right)),
          dir = p.yaw + Math.atan2(right, forward);
        heading = dir;
        const rate = fast ? 103 : clamp(14 + p.altitude * 0.51, 22, 55);
        step = (Math.min(1, hypot(forward, right)) * dt * rate) / l;
        const x = p.x + step * sin(dir),
          y = p.y + step * cos(dir);
        p.x = clamp(x, -1139, 1499);
        p.y = clamp(y, -739, 1269);
        p.altitude = clamp(
          p.altitude + dt * rise * (fast ? 87 : clamp(11 + p.altitude * 0.42, 17, 43)),
          2.1,
          1850,
        );
        speed = dt ? step / dt : 0;
      }
      feet = p.altitude - 1.68;
    } else {
      if (p.mode === "car") car(dt, forward, right + turn, brake, fast);
      else walk(dt, input);
      const z = ground(p.x, p.y);
      if (z >= 0)
        feet = Math.abs(z - feet) < 0.004 ? z : feet + (z - feet) * (1 - Math.exp(-dt * 23));
      if (jump > 0 || vertical > 0) {
        vertical -= dt * 11.8;
        jump = Math.max(0, jump + vertical * dt);
        // The first frame after idle has dt = 0. Keep an upward impulse until integration.
        if (!jump && vertical < 0) vertical = 0;
      }
    }
    pace += abs(step);
    return !!(
      speed ||
      steer ||
      jump ||
      vertical ||
      lift ||
      touchdown ||
      (Math.abs(ground(p.x, p.y) - feet) > 0.005 && p.mode !== "fly")
    );
  }
  function trace(dx: number, dy: number, d: number, dt: number) {
    step = 0;
    if (!d || !dt) return true;
    const dir = Math.atan2(dx, dy),
      n = Math.max(1, Math.ceil(d / 0.095));
    for (let i = 0; i < n; i++) {
      const x = p.x + (d / n) * sin(dir),
        y = p.y + (d / n) * cos(dir);
      const z = ground(x, y);
      if (!valid(x, y) || z < 0 || Math.abs(z - ground(p.x, p.y)) > 0.57) {
        speed = 0;
        blocked = true;
        return false;
      }
      step += d / n;
      p.x = x;
      p.y = y;
      feet += (z - feet) * (1 - Math.exp((-dt * 26) / n));
    }
    blocked = false;
    heading = dir;
    pace += step;
    speed = step / dt;
    return true;
  }
  function hop() {
    if (!jump && p.mode === "walk") vertical = 4.45;
  }
  // A shared camera link has no player on the ground. Its first reset
  // happens when the user leaves the picture and loads their saved pose.
  if (!deferLanding) reset();
  return {
    advance,
    trace,
    reset,
    stop,
    takeoff,
    land,
    hop,
    get speed() {
      return speed;
    },
    get step() {
      return step;
    },
    get heading() {
      return heading;
    },
    get steer() {
      return steer;
    },
    get jump() {
      return jump;
    },
    get feet() {
      return feet + jump;
    },
    get pace() {
      return pace;
    },
    get busy() {
      return touchdown;
    },
    get blocked() {
      return blocked;
    },
  };
}
export type Motion = ReturnType<typeof motion>;
