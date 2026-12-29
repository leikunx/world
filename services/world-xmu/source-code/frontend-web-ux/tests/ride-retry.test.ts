import { expect, test } from "bun:test";
import { Passenger } from "../src/pages/home/passenger";
import { directions, findDeparture, Ride } from "../src/pages/home/ride-journey";
import { coachPose, Fleet, overlaps } from "../src/pages/home/transit-fleet";
import { transitNetwork } from "../src/pages/home/transit-path";

const { routes } = transitNetwork();
const leg = directions(routes, "westBack").find((l) => l.route.line.number === "92")!;

async function retry(clearAfter: number) {
  const fleet = new Fleet([leg.route]);
  const ticket = findDeparture(leg, fleet.buses, {
    bodies: () => [],
    advance: () => fleet.advance(0.1),
  });
  let result = ticket.next();
  while (!result.done) result = ticket.next();
  const bus = result.value!;
  const ride = new Ride(bus);
  ride.toggle();
  const blocker = coachPose(bus.track, bus.s + 11, bus.scale);
  expect(overlaps(blocker, bus.pose)).toBe(false);
  while (bus.wait > 0) fleet.advance(0.1, [blocker]);

  // Keep the real passenger clock, bell, stop detection and fleet. Only the
  // presentation and the duration of the obstruction are controlled here.
  let ticks = 0;
  let exit: string | undefined;
  const passenger = Object.assign(Object.create(Passenger.prototype), {
    ride,
    timer: 0,
    still: 0,
    input: { g: {} },
    view: { place() {} },
    transit: {
      fleet,
      move(dt: number) {
        fleet.advance(dt, ++ticks <= clearAfter ? [blocker] : []);
      },
    },
    refresh() {},
    cue() {},
    leave(id: string) {
      exit = id;
    },
  }) as { skip(panel: HTMLDialogElement, ride: Ride): Promise<void>; still: number };
  const run = async () => {
    const panel = {
      open: true,
      dataset: {},
      querySelector: () => ({}),
      close() {
        this.open = false;
      },
    };
    await passenger.skip(panel as unknown as HTMLDialogElement, ride);
    expect(panel.open).toBe(false);
  };
  const previous = ["document", "requestAnimationFrame"].map(
    (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
  );
  try {
    Object.defineProperties(globalThis, {
      document: { value: { hidden: false, getElementById: () => ({}) }, configurable: true },
      requestAnimationFrame: { value: (f: () => void) => queueMicrotask(f), configurable: true },
    });
    await run();
    expect(ticks).toBe(200);
    expect(passenger.still).toBeCloseTo(20);
    expect(ride.requested).toBe(true);
    expect(exit).toBeUndefined();
    await run();
    return { ticks, exit, ride, still: passenger.still };
  } finally {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
}

test("retrying a blocked skip still stops after another 20 seconds in a persistent queue", async () => {
  const result = await retry(Infinity);
  expect(result.ticks).toBe(400);
  expect(result.still).toBeCloseTo(40);
  expect(result.exit).toBeUndefined();
  expect(result.ride.requested).toBe(true);
});

test("a retry can follow the same coach to the requested stop once the queue moves", async () => {
  const result = await retry(239);
  expect(result.exit).toBe("west");
  expect(result.ride.current).toBe(leg.next);
  expect(result.ride.bus.speed).toBe(0);
  expect(result.ride.bus.wait).toBeGreaterThan(0);
});
