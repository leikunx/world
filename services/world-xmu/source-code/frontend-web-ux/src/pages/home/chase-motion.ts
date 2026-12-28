import { MathUtils } from "three";
import type { Game } from "./game";

// Preserve a horizontal angle of about 32 degrees on tall phones when
// the chase camera cannot back away from a wall or a passing coach.
export function walkingFov(aspect: number, base: number) {
  return aspect >= 0.44
    ? base
    : Math.max(base, Math.min(80, (360 / Math.PI) * Math.atan(0.285 / aspect)));
}

// A rider can head sideways across the view at speed. Look ahead along
// that path for parked coaches and corners that would cut across the boom.
// This is only a preference. The current camera ray always has priority.
export function ridingTarget(
  ideal: number,
  speed: number,
  blocked: (back: number, ahead: number) => boolean,
) {
  if (speed < 2) return ideal;
  let target = ideal;
  const step = Math.min(1.2, speed * 0.08);
  for (let i = 1; i <= 7; i++) {
    const ahead = i * step;
    const margin = ((ahead - step) / speed) * 13;
    if (margin >= target) break;
    for (let back = 0.5; back < target - margin; back += 1.15) {
      if (!blocked(back, ahead)) continue;
      target = Math.min(target, back - 0.26 + margin);
      break;
    }
  }
  return target;
}

// The camera must be clear before it can rise past a walker's shoulder.
// Keep the last tested point. If even the first sample hits, the caller
// checks the shorter fallback after easing the boom.
export function cameraReach(
  ideal: number,
  ground: "bike" | "walk" | "stairs" | undefined,
  blocked: (back: number) => boolean,
) {
  // A coarse step can miss a stair rail or lose the last clear shoulder view.
  const stairs = ground === "stairs";
  let clear = stairs ? 0.22 : 0.48;
  for (let back = stairs ? 0.32 : 0.5; back < ideal; back += stairs ? 0.1 : 0.24) {
    if (blocked(back)) {
      if (stairs) {
        if (clear === 0.22) return clear;
        return lastFree(clear, back, blocked);
      }
      if (ground === "walk") return clear;
      return ground === "bike" ? back - 0.26 : Math.max(0.48, back - 0.22);
    }
    clear = back;
  }
  return stairs && ideal > clear && blocked(ideal) ? lastFree(clear, ideal, blocked) : ideal;
}

// The coarse sweep catches thin rails. Refine the nearest contact to within
// 3.2 mm so the lens does not ratchet through 10 cm increments on descent.
function lastFree(lo: number, hi: number, blocked: (back: number) => boolean) {
  for (let j = 0; j < 5; j++) {
    const b = (lo + hi) * 0.5;
    if (blocked(b)) hi = b;
    else lo = b;
  }
  return lo;
}

const walkingShoulders = [0.36, 0.72, 1.08, 1.44, 1.8];

type WalkProbe = (turn: number, back: number, ahead: number, radius: number) => boolean;

// Move around a wall or trunk at shoulder height. Sampling the walker's
// recent path gives the boom time to move before the direct ray is cut off.
export function walkingBoom(
  ideal: number,
  priorTurn: number | undefined,
  velocity: number,
  dt: number,
  blocked: WalkProbe,
  preferred?: number,
) {
  const figure = Math.min(ideal, 2.65);
  const leads: number[] = [];
  const horizon = Math.min(4.6, velocity * 0.5);
  const samples = Math.ceil(horizon / 0.7);
  for (let i = 1; i <= samples; i++) {
    const ahead = (i * horizon) / samples;
    if (blocked(0, 0, ahead, 0.16)) break;
    leads.push(ahead);
  }

  const actual = (turn: number, max: number) => {
    const hit = (back: number) => blocked(turn, back, 0, 0.16);
    const samples = Math.ceil(max / 0.16);
    for (let i = 1; i <= samples; i++) {
      const back = (max * i) / samples;
      if (hit(back)) return lastFree((max * (i - 1)) / samples, back, hit);
    }
    return max;
  };
  const forecast = (turn: number, max: number, anticipating: boolean) => {
    let reach = max;
    for (const ahead of leads) {
      const margin = anticipating ? (ahead / velocity) * 6 : 0;
      for (let back = 0.24; back < reach - margin; back += 0.39) {
        if (!blocked(turn, back, ahead, 0.25)) continue;
        reach = Math.min(reach, Math.max(0.2, back - 0.25) + margin);
        break;
      }
    }
    return reach;
  };

  const preferredClear = preferred !== undefined && actual(preferred, figure) >= figure * 0.65;
  const direct = preferredClear ? undefined : actual(0, ideal);
  let desired = preferredClear ? preferred : 0;
  const directFigure = direct === undefined ? figure : forecast(0, Math.min(figure, direct), false);
  if (directFigure < figure - 0.025) {
    let best = directFigure;
    const previous = priorTurn ?? 0;
    const side = Math.sign(previous) || 1;
    const consider = (turn: number) => {
      const clear = actual(turn, figure);
      const future = forecast(turn, clear, false);
      const quality = future - 0.11 * Math.abs(turn) - 0.15 * Math.abs(turn - previous);
      if (quality > best) {
        desired = turn;
        best = quality;
      }
    };
    if (previous) consider(previous);
    for (const offset of walkingShoulders) {
      consider(side * offset);
      consider(-side * offset);
    }
  }
  const step = 4.5 * dt;
  let turn =
    priorTurn === undefined
      ? desired
      : priorTurn + MathUtils.clamp(desired - priorTurn, -step, step);
  if (priorTurn && turn !== priorTurn) {
    const present = actual(priorTurn, figure);
    // Returning across a trunk can cut the swing short even after the
    // direct ray has cleared it. Wait on the available side of the trunk.
    if (actual(turn, figure) + 0.04 < present && forecast(turn, present, true) < present - 0.04)
      turn = priorTurn;
  }
  const reach = !turn && direct !== undefined ? direct : actual(turn, ideal);
  return { turn, reach, target: forecast(turn, ideal, true) };
}

// Leave the camera on the same bearing. As the boom retracts, lift the
// eye over the player instead of ending up against the helmet. Check the
// space above in small steps so we never jump through a thin ceiling.
export function groundCameraLift(
  back: number,
  blocked: (rise: number) => boolean,
  riding: boolean,
  portrait: boolean,
) {
  const range = riding ? 3.95 : 2.85;
  if (back >= range) return 0;
  const t = Math.min(1, (range - back) / (range - 0.5));
  const height = riding ? (portrait ? 4.5 : 3.8) : 3.25;
  const rise = height * t * t * (3 - 2 * t);
  const steps = Math.ceil(rise / 0.21);
  for (let i = 1; i <= steps; i++) {
    if (blocked((i * rise) / steps)) return ((i - 1) * rise) / steps;
  }
  return rise;
}

type Travel = Pick<
  Game,
  | "speed"
  | "manualView"
  | "firstPerson"
  | "driving"
  | "flying"
  | "biking"
  | "boating"
  | "falling"
  | "relocations"
>;

// A small change in lens angle makes acceleration legible without banking
// the horizon or changing the aim, the controls, or the collision probe.
export class ChaseMotion {
  private location = -1;
  private widening = 0;
  private limit = Infinity;
  private floor = NaN;
  private support = NaN;

  // Filter the continuous incline twice. Both stages have positive weights,
  // so even a one-frame reversal cannot introduce a spring oscillation.
  // A relocation or a change of travel mode resets both stages together.
  elevation(target: number, dt: number, walking: boolean, relocated: boolean) {
    if (!walking) {
      this.floor = this.support = NaN;
      return target;
    }
    if (relocated || !Number.isFinite(this.floor) || Math.abs(target - this.floor) > 0.65)
      return (this.floor = this.support = target);
    const weight = -Math.expm1(-17.6 * Math.max(0, dt));
    this.support += (target - this.support) * weight;
    this.floor += (this.support - this.floor) * weight;
    if (Math.abs(target - this.floor) + Math.abs(target - this.support) < 0.0001)
      this.floor = this.support = target;
    return this.floor;
  }

  lens(g: Travel, dt: number, reduced: boolean) {
    if (this.location !== g.relocations || g.firstPerson) {
      this.location = g.relocations;
      this.widening = 0;
      this.limit = Infinity;
    }
    // Reduced motion suppresses speed zoom, not collision history. Clearing
    // the boom limit here would let it jump out at every stairwell jamb.
    if (reduced || g.firstPerson) return (this.widening = 0);
    const speed = Math.max(0, g.speed);
    const [start, span, degrees] = g.flying
      ? [20, 60, 5.2]
      : g.driving
        ? [4, 18, 4.6]
        : g.biking
          ? [9, 28, 4.2]
          : g.boating
            ? [5, 10, 2.8]
            : [5, 5, 1.7];
    const v = Math.min(1, Math.max(0, (speed - start) / span));
    const target = g.falling || g.manualView > 0 ? 0 : v * v * (3 - 2 * v) * degrees;
    this.widening += (target - this.widening) * (1 - Math.exp(-6 * dt));
    if (Math.abs(this.widening - target) < 0.003) this.widening = target;
    return this.widening;
  }
  // Retract immediately at a wall. After passing it, settle back to the
  // original framing instead of moving several metres in a single frame.
  clearance(ideal: number, safe: number, dt: number, enabled: boolean, target = ideal) {
    if (!enabled) {
      this.limit = Infinity;
      return safe;
    }
    const previous = Math.min(this.limit, ideal);
    const step = dt * 13;
    this.limit = Math.min(safe, previous + step, Math.max(target, previous - step));
    if (this.limit >= ideal - 0.001) this.limit = Infinity;
    return Math.min(this.limit, safe);
  }
}
