import { CheckpointRun } from "@libraries/campus-ui/checkpoints";
import { landmarks, spawn } from "./places";

export const gates = landmarks.slice(0, 3).map((p) => ({ ...p.landing!, name: p.name }));
export const seconds = 48;

export class Run extends CheckpointRun {
  constructor(now: number) {
    super(now, { gates, seconds, radius: 5 });
  }
}

// A game route across the western edge of the ceremonial lawn.
export const shuttle = [
  { ...spawn, name: "南门外" },
  { x: -393, z: 536, name: "南门" },
  { x: -393, z: 438, name: "仪典草坪" },
  { x: -393, z: 360, name: "西区图书馆" },
];
export type JourneyData = { stamps: string[]; photos: string[]; best: number | null };
// Another tab may have visited a different landmark while this one was
// asleep. Keep the order in the saved journal and the fastest completed run.
export function mergeProgress(saved: JourneyData, earned: JourneyData): JourneyData {
  return {
    stamps: [...new Set([...saved.stamps, ...earned.stamps])],
    photos: [...new Set([...saved.photos, ...earned.photos])],
    best:
      saved.best === null || earned.best === null
        ? (saved.best ?? earned.best)
        : Math.min(saved.best, earned.best),
  };
}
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
