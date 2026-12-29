import { expect, test } from "bun:test";
import { TourTimeline } from "../src/tour-clock";

class Tour extends TourTimeline {
  constructor(public durationMs: number) {
    super();
  }
}

test("resume keeps the paused frame and ignores timestamps queued before the click", () => {
  const tour = new Tour(400);
  tour.resume(100);
  expect(tour.advance(200)).toBe(0.25);
  tour.resume(5000);
  for (const frame of [4900, 5000, 1200]) expect(tour.advance(frame)).toBe(0.25);
  expect(tour.advance(5100)).toBe(0.5);
  expect(tour.advance(5075)).toBe(0.5);
  expect(tour.advance(5200)).toBe(0.75);
});

test("fractions accumulate without rounding and late frames stop at the endpoint", () => {
  const tour = new Tour(1000);
  expect(tour.progress).toBe(0);
  tour.resume(22.25);
  expect(tour.advance(22.75)).toBe(0.0005);
  expect(tour.advance(1022)).toBe(0.99975);
  expect(tour.advance(1022.25)).toBe(1);
  expect(tour.advance(5000)).toBe(1);
  tour.reset();
  expect(tour.progress).toBe(0);
  expect(tour.advance(4999)).toBe(0);
  expect(tour.advance(5250)).toBe(0.25);
});

test("a new route uses its own duration without changing another tour", () => {
  const a = new Tour(100);
  const b = new Tour(400);
  a.resume(10);
  b.resume(20);
  expect(a.advance(60)).toBe(0.5);
  expect(b.advance(120)).toBe(0.25);
  a.reset();
  a.durationMs = 200;
  a.resume(60000);
  expect(a.advance(60010)).toBe(0.05);
  expect(a.advance(60400)).toBe(1);
  expect(b.advance(220)).toBe(0.5);
});
