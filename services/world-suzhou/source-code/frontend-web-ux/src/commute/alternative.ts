import type * as T from "three";
import { clamp, type Pose } from "../geography";
import { delta, locate, type Destination, type Path } from "./routes";
import type { Hooks, Show } from "./directions";

export type Mode = "cycle" | "metro";
export type Transport = {
  pause(): void;
  dispose(): void;
  tick(dt: number, forward: number, side: number, fast: boolean): boolean;
  prompt(): void;
  draw(camera: T.PerspectiveCamera): void;
  readonly moving: boolean;
  readonly locked: boolean;
  readonly underground?: boolean;
  readonly between?: boolean;
  readonly cutaway?: boolean;
  readonly height?: number;
  readonly station?: string;
};
export type Alternative = {
  mode: Mode;
  path: Path;
  label: string;
  // Rejoin only the pedestrian or cycling part, never a track below a street.
  rejoin(p: Pose): number;
  start(h: Hooks, show: Show, finish: () => void): Transport;
};
export type Planner = (to: Destination, from: Destination) => Alternative;

// Time compression advances the same physical path and brakes as a normal
// trip. Never take a shortcut between endpoints, even after a slow frame.
export function clockRate(wake: () => void) {
  let rate = 1;
  return {
    get value() {
      return rate;
    },
    get label() {
      return rate === 1 ? "快进" : rate + "×";
    },
    toggle() {
      rate = rate === 1 ? 4 : rate === 4 ? 12 : 1;
      wake();
    },
    run(dt: number, assisted: boolean, step: (seconds: number) => boolean) {
      const duration = assisted ? dt * rate : dt;
      const n = Math.ceil(duration * 30);
      for (let i = 0; i < n; i++) if (!step(duration / n)) break;
    },
  };
}

export function placeAt(path: Path, along: number, from = 0) {
  let leg = path.legs[from]!;
  while (from + 1 < path.legs.length && along > leg.start + leg.length) leg = path.legs[++from]!;
  const f = clamp((along - leg.start) / leg.length, 0, 1);
  return {
    x: leg.a[0] + f * (leg.b[0] - leg.a[0]),
    z: leg.a[1] + f * (leg.b[1] - leg.a[1]),
    yaw: leg.yaw,
  };
}
export function progress(path: Path, p: Pose) {
  const fix = locate(path, p);
  const end = Math.hypot(path.goal[0] - p.x, path.goal[1] - p.z);
  return { ...fix, end, close: end < 0.32 && fix.remaining < 0.6 };
}
type Walker = Pick<Hooks, "p" | "move" | "look">;
export function follow(
  h: Walker,
  path: Path,
  dt: number,
  speed: number,
  limit: number,
  cycle: boolean,
) {
  const { p } = h;
  const fix = progress(path, p);
  if (fix.close || fix.offset > 7) return { ...fix, speed: 0, distance: 0 };
  const target = placeAt(path, fix.along + (cycle ? 1.06 + speed * 0.13 : 0.83), fix.index);
  const desired = Math.atan2(target.x - p.x, p.z - target.z);
  const turn = delta(desired - p.yaw);
  const maxTurn = dt * (cycle ? 2.2 : 3.18);
  h.look(p, clamp(turn, -maxTurn, maxTurn), clamp(-0.061 - p.pitch, -dt, dt));
  const error = Math.abs(delta(desired - p.yaw));
  // Anticipate sharp bends into the park and both narrow cycling decks.
  for (let i = fix.index; i < path.legs.length - 1; i++) {
    const leg = path.legs[i]!,
      left = leg.start + leg.length - fix.along;
    if (left > 26) break;
    const bend = Math.abs(delta(path.legs[i + 1]!.yaw - leg.yaw));
    if (bend > 0.37)
      limit = Math.min(limit, Math.sqrt((bend > 1 ? 2 : 7) + 5 * Math.max(0, left - 2)));
  }
  const demand = Math.min(
    limit,
    error > 1.02 ? 0 : error > 0.45 ? 1.34 : limit,
    Math.max(0.54, fix.end * 1.65),
    Math.sqrt(5 * fix.end),
  );
  speed += clamp(demand - speed, -(cycle ? 4.4 : 8) * dt, (cycle ? 1.88 : 4.55) * dt);
  const x = p.x,
    z = p.z;
  if (speed > 0) h.move(p, 1, 0, Math.min(speed * dt, fix.end));
  const distance = Math.hypot(p.x - x, p.z - z);
  return { ...fix, speed, distance };
}
