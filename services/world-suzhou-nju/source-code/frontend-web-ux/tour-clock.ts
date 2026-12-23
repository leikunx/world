export class TourClock {
  durationMs = 120_000;
  private lastFrame = 0;
  private elapsed = 0;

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

  skip(now: number) {
    this.elapsed = Math.min(this.durationMs - 200, this.elapsed + this.durationMs / 12);
    this.lastFrame = now;
  }
  reset() {
    this.elapsed = 0;
  }
}
