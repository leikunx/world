import recreation from "../../../../../data/osm/recreation.json" with { type: "json" };
import type { Game } from "./game";
import { inside, span, type Outline } from "./geography";
import { sportsLocal } from "./haiyun-sports-grade";

type Walker = Pick<
  Game,
  "player" | "walkingOnGround" | "falling" | "underground" | "onOverpass" | "relocations"
>;
type Phase = "idle" | "running" | "complete" | "invalid";
export type HaiyunLapInvalidReason = "off-track" | "vehicle" | "backtrack" | "relocated";
export type HaiyunLapResult = { elapsedMs: number; deltaMs?: number };

const track = recreation.track.r20294581;
const outer = track.outer[0] as Outline;
const infield = track.inner[0] as Outline;
const bounds = span(outer);

// These match the straights and bend centres of the lane paint in haiyun-sports.
// Use a middle lane to map progress continuously across the width of the track.
const centre = 42.23;
const nearBend = 214.45;
const farBend = 284.35;
const straight = farBend - nearBend;
const radius = 24.6 + 3 * 1.285;
const halfTurn = Math.PI * radius;
const circuit = 2 * (straight + halfTurn);
const departure = 2;
const backtrack = 4;
// The movement loop simulates at most 120 ms per frame at up to 10.7 m/s.
const maximumStep = 1.5;

function onTrack(x: number, z: number) {
  return (
    Math.abs(x - bounds.x) <= bounds.w / 2 &&
    Math.abs(z - bounds.z) <= bounds.d / 2 &&
    inside(outer, x, z) &&
    !inside(infield, x, z)
  );
}

function coursePosition(x: number, z: number) {
  const [u, v] = sportsLocal(x, z);
  const side = u - centre;
  if (v > farBend) return straight + radius * Math.atan2(v - farBend, -side);
  if (v < nearBend) return 2 * straight + halfTurn + radius * Math.atan2(nearBend - v, side);
  return side < 0 ? v - nearBend : straight + halfTurn + farBend - v;
}

type Run = {
  x: number;
  z: number;
  position: number;
  startedAt: number;
  sampledAt: number;
  relocations: number;
  direction: number;
  distance: number;
  furthest: number;
};

export function createHaiyunLap(game: Walker) {
  let run: Run | undefined;
  let phase: Phase = "idle";
  let reason: HaiyunLapInvalidReason | undefined;
  let result: HaiyunLapResult | undefined;

  function onFoot() {
    return game.walkingOnGround && !game.falling && !game.underground && !game.onOverpass;
  }

  function canStart() {
    const { x, z } = game.player;
    return !run && onFoot() && onTrack(x, z);
  }

  function start(nowMs: number) {
    if (!Number.isFinite(nowMs) || !canStart()) return false;
    const { x, z } = game.player;
    run = {
      x,
      z,
      position: coursePosition(x, z),
      startedAt: nowMs,
      sampledAt: nowMs,
      relocations: game.relocations,
      direction: 0,
      distance: 0,
      furthest: 0,
    };
    phase = "running";
    reason = undefined;
    return true;
  }

  function invalidate(next: HaiyunLapInvalidReason) {
    run = undefined;
    reason = next;
    phase = "invalid";
  }

  function update(nowMs: number) {
    if (!run || !Number.isFinite(nowMs) || nowMs < run.sampledAt) return;
    if (!onFoot()) return invalidate("vehicle");
    const { x, z } = game.player;
    const step = Math.hypot(x - run.x, z - run.z);
    if (game.relocations !== run.relocations || step > maximumStep) return invalidate("relocated");
    if (!onTrack(x, z) || (step > 0 && !onTrack((x + run.x) / 2, (z + run.z) / 2)))
      return invalidate("off-track");

    const position = coursePosition(x, z);
    const change = position - run.position;
    // Unwrap the local course position at the join between the first straight and the near bend.
    const previousDistance = run.distance;
    run.distance += change - circuit * Math.round(change / circuit);
    if (!run.direction && Math.abs(run.distance) >= departure)
      run.direction = Math.sign(run.distance);
    const advance = run.distance * run.direction;
    if (run.furthest - advance > backtrack) return invalidate("backtrack");
    run.furthest = Math.max(run.furthest, advance);

    if (advance >= circuit - 1e-8) {
      // Interpolate the instant the walker crossed the selected line at this refresh rate.
      const before = previousDistance * run.direction;
      const part = Math.min(1, (circuit - before) / (advance - before));
      const elapsedMs = run.sampledAt + part * (nowMs - run.sampledAt) - run.startedAt;
      result = result ? { elapsedMs, deltaMs: elapsedMs - result.elapsedMs } : { elapsedMs };
      run = undefined;
      phase = "complete";
      return;
    }

    run.x = x;
    run.z = z;
    run.position = position;
    run.sampledAt = nowMs;
  }

  function cancel() {
    run = undefined;
    reason = undefined;
    phase = "idle";
  }

  return {
    canStart,
    start,
    update,
    cancel,
    get phase() {
      return phase;
    },
    get elapsedMs() {
      if (run) return run.sampledAt - run.startedAt;
      return phase === "complete" ? (result?.elapsedMs ?? 0) : 0;
    },
    get progress() {
      if (run) return Math.max(0, (run.distance * run.direction) / circuit);
      return phase === "complete" ? 1 : 0;
    },
    get result() {
      return result;
    },
    get reason() {
      return reason;
    },
  };
}
