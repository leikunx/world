/** The map owns pause events and supplies frame timestamps in milliseconds. */
export abstract class TourTimeline {
  protected abstract readonly durationMs: number;
  private lastFrame = 0;
  protected elapsed = 0;

  get progress() {
    return this.elapsed / this.durationMs;
  }

  resume(now: number) {
    this.lastFrame = now;
  }

  advance(now: number) {
    // A queued animation frame can predate the click that resumed the tour.
    if (now > this.lastFrame) {
      this.elapsed = Math.min(this.durationMs, this.elapsed + (now - this.lastFrame));
      this.lastFrame = now;
    }
    return this.progress;
  }

  reset() {
    this.elapsed = 0;
  }
}
