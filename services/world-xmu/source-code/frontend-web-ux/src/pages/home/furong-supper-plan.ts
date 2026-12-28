import { furongHall } from "./furong-court";

const c = Math.cos(furongHall.yaw);
const s = Math.sin(furongHall.yaw);
export function furongSupperWorld(u: number, v: number) {
  return { x: furongHall.x + u * c + v * s, z: furongHall.z - u * s + v * c };
}

export function furongSupperLocal({ x, z }: { x: number; z: number }) {
  const dx = x - furongHall.x;
  const dz = z - furongHall.z;
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

export const furongSupperStations = {
  floor: 1,
  slab: 0.625,
  counter: { u: -9.5, v: -27, name: "大众菜" },
  order: { u: -10.63, v: -25.5 },
  collect: { u: -8.37, v: -25.5 },
  table: { u: -8.57, v: -19.482 },
  chair: { u: -8.57, v: -18.88 },
  approach: { u: -7.48, v: -18.88 },
  orientation: -furongHall.yaw,
  eatingMs: 1800,
} as const;

export type FurongSupperPhase = "idle" | "ordered" | "carrying" | "seated" | "eating" | "finished";
export type FurongSupperSpot = { u: number; v: number; floor: number };
type Action = "menu" | "collect" | "sit" | "eat" | "stand";

function within(spot: FurongSupperSpot | undefined, at: { u: number; v: number }, radius: number) {
  return spot?.floor === 1 && Math.hypot(spot.u - at.u, spot.v - at.v) <= radius;
}

export function createFurongSupperSession() {
  let phase: FurongSupperPhase = "idle";
  let started = 0;

  function offer(spot: FurongSupperSpot | undefined, seated = false): Action | undefined {
    if (seated) {
      if (phase === "seated") return "eat";
      if (phase === "finished") return "stand";
      return;
    }
    if (phase === "idle" || phase === "finished")
      return within(spot, furongSupperStations.order, 1) ? "menu" : undefined;
    if (phase === "ordered")
      return within(spot, furongSupperStations.collect, 1) ? "collect" : undefined;
    if (phase === "carrying")
      return within(spot, furongSupperStations.approach, 0.42) ? "sit" : undefined;
  }

  return {
    get phase() {
      return phase;
    },
    offer,
    order(spot: FurongSupperSpot | undefined) {
      if (offer(spot) !== "menu") return false;
      phase = "ordered";
      return true;
    },
    collect(spot: FurongSupperSpot | undefined) {
      if (offer(spot) !== "collect") return false;
      phase = "carrying";
      return true;
    },
    sit(spot: FurongSupperSpot | undefined) {
      if (offer(spot) !== "sit") return false;
      phase = "seated";
      return true;
    },
    eat(now: number) {
      if (phase !== "seated") return false;
      phase = "eating";
      started = now;
      return true;
    },
    advance(now: number) {
      if (phase !== "eating") return;
      const progress = Math.max(0, (now - started) / furongSupperStations.eatingMs);
      if (progress >= 1) phase = "finished";
      else return progress;
    },
    stand() {
      if (phase === "eating" || phase === "seated") phase = "carrying";
    },
    reset() {
      phase = "idle";
    },
  };
}
