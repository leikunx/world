import { CheckpointRun } from "@libraries/campus-ui/checkpoints";
import { landmarks, spawn } from "./places";

export const gates = landmarks.slice(0, 3).map((p) => ({ ...p.landing!, name: p.name }));
export const seconds = 48;

export class Run extends CheckpointRun {
  constructor(now: number) {
    super(now, { gates, seconds, radius: 5 });
  }
}

// A game-only sightseeing line on the paved section of the south axis.
// Passengers may disembark between stops. This is not a real timetable.
export const shuttle = [
  { ...spawn, name: "南门广场" },
  { x: -50, z: 305, name: "南门" },
  { x: -59, z: 250, name: "林荫道" },
  { x: -65, z: 203, name: "图书馆南阶" },
];
export type JourneyData = { stamps: string[]; photos: string[]; best: number | null };
export function isProgress(v: unknown): v is JourneyData {
  const data = v as JourneyData;
  const valid = (array: unknown) =>
    Array.isArray(array) &&
    array.length <= landmarks.length &&
    array.every((k) => landmarks.some((p) => p.key === k)) &&
    new Set(array).size === array.length;
  return (
    !!data &&
    valid(data.stamps) &&
    valid(data.photos) &&
    (data.best === null || (Number.isFinite(data.best) && data.best > 0 && data.best <= seconds))
  );
}
