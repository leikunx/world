import { distance, landmarks, spawn, type Point } from "./places";

export const gates = landmarks.slice(0, 3).map((p) => ({ ...p.landing!, name: p.name }));
export const seconds = 48;

// A run counts visits in order only. Pauses neither earn nor spend time.
export class Run {
  index = 0;
  private accumulated = 0;
  private since: number | null = null;
  constructor(now: number) {
    this.since = now;
  }
  elapsed(now: number) {
    return (this.accumulated + (this.since == null ? 0 : Math.max(0, now - this.since))) / 1000;
  }
  pause(now: number) {
    if (this.since == null) return;
    this.accumulated += Math.max(0, now - this.since);
    this.since = null;
  }
  resume(now: number) {
    this.since ??= now;
  }
  get active() {
    return this.since != null;
  }
  advance(p: Point, now: number) {
    if (!this.active || this.index >= gates.length) return;
    if (this.elapsed(now) >= seconds) {
      this.pause(now);
      return "expired";
    }
    if (distance(p, gates[this.index]) > 5) return;
    this.index++;
    if (this.index === gates.length) {
      this.pause(now);
      return "finish";
    }
    return "pass";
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
