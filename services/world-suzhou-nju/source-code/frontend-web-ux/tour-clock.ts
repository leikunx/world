import { TourTimeline } from "@libraries/campus-ui/tour-clock";

export class TourClock extends TourTimeline {
  durationMs = 120_000;

  skip(now: number) {
    this.elapsed = Math.min(this.durationMs - 200, this.elapsed + this.durationMs / 12);
    this.resume(now);
  }
}
