import { distance, type Point } from "./places";

type Course = { gates: readonly Point[]; seconds: number; radius: number };

// Timestamps are in milliseconds. Only active intervals count toward the time limit.
export class CheckpointRun {
  readonly #course: Course;
  index = 0;
  private accumulated = 0;
  private since: number | null;

  constructor(now: number, course: Course) {
    this.#course = course;
    this.since = now;
  }

  elapsed(now: number) {
    return (this.accumulated + (this.since == null ? 0 : Math.max(0, now - this.since))) / 1000;
  }

  countdown(now: number) {
    const left = this.#course.seconds - this.elapsed(now);
    if (left <= 0) return;
    const seconds = Math.ceil(left);
    // Aim just past the next second boundary and avoid a tight loop near it.
    const delayMs = Math.min(1000, Math.max(16, (left - seconds + 1) * 1000 + 3));
    return { seconds, delayMs };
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
    const { gates, seconds, radius } = this.#course;
    if (!this.active || this.index >= gates.length) return;
    if (this.elapsed(now) >= seconds) {
      this.pause(now);
      return "expired";
    }
    if (distance(p, gates[this.index]!) > radius) return;
    this.index++;
    if (this.index === gates.length) {
      this.pause(now);
      return "finish";
    }
    return "pass";
  }
}
