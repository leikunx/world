import { TourTimeline } from "@libraries/campus-ui/tour-clock";

export class TourClock extends TourTimeline {
  protected get durationMs() {
    return 42_000;
  }
}
