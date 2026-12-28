import { librarySouth } from "../src/library-entrance-plan";
import { expect, test } from "bun:test";
import { gym, threshold, doorClearance } from "../src/gym-plan";
import { cameraBlocked, initial, surface } from "../src/navigation";
import { gap, rad, type Point } from "../src/site";
import { supports } from "../src/south-bend";
import { southGate } from "../src/fixtures";
import { guided } from "../src/guided";
import { letterY, letterZ } from "../src/shuren-plan";
import { trails, trailTrip } from "../src/trails";

function centre(id: string, label: string) {
  const route = trails.find((item) => item.id === id)!;
  const [index, heading, pitch] = route.stops.find((s) => s[3] === label)!;
  const [x, z] = route.path[index]!;
  return {
    x,
    z,
    y: surface(x, z) + 1.7,
    dx: Math.sin(heading * rad),
    dz: -Math.cos(heading * rad),
    dy: Math.tan(pitch * rad),
  };
}

test("R16 looks across the field between the pillars of the south wing", () => {
  const { x, z, dx, dz } = centre("R16", "西南活动场");
  const sight: Point = [x + 22 * dx, z + 22 * dz];
  expect(sight[1]).toBeLessThan(18);
  supports((a, b, width, depth) => {
    // Leave a margin on either side of the central ray, even for a rotated column.
    expect(gap(a, b, [x, z], sight)).toBeGreaterThan(Math.hypot(width, depth) / 2 + 0.15);
  });
});

test("R22 shows the approach beside the courts, then looks through the gym portal", () => {
  const path = centre("R22", "体育馆北侧步道");
  expect(path.dx).toBeGreaterThan(0);
  const next = path.z + 12 * path.dz;
  expect(next).toBeGreaterThan(0);
  expect(next).toBeLessThan(gym.frame);
  const door = centre("R22", "体育馆北侧通道");
  expect(door.dz).toBeGreaterThan(0);
  const t = (gym.back - door.z) / door.dz;
  const h = door.y + t * door.dy - threshold;
  expect(h).toBeGreaterThan(0);
  expect(h).toBeLessThan(doorClearance);
  expect(Math.abs(door.x + t * door.dx - gym.x)).toBeLessThan(1);
});

for (const [id, reverse] of [
  ["R14", false],
  ["R16", false],
  ["R17", false],
  ["R18", false],
  ["R23", false],
  ["R24", true],
] as const) {
  test(id + " keeps an open view down the path on arrival", () => {
    const { dest } = trailTrip(id, reverse)!;
    const { x, z, pitch, heading } = dest;
    const eye = surface(x, z) + 1.7;
    // Keep the central four degrees clear, including the small residual
    // rotation after the guide comes to rest at different frame rates.
    for (const offset of [-2, 0, 2]) {
      const angle = (heading + offset) * rad;
      for (let i = 1; i <= (id === "R18" ? 180 : 90); i++) {
        const d = i / 10;
        expect(
          cameraBlocked(
            x + d * Math.sin(angle),
            eye + d * Math.tan(pitch * rad),
            z - d * Math.cos(angle),
          ),
        ).toBe(false);
      }
    }
  });
}

test("the Chengde to dining hall tour starts inside, looking into the classroom", () => {
  const { start, dest } = trailTrip("R06", false)!;
  expect(dest.looks?.get(0)?.slice(0, 2)).toEqual([start.heading, start.pitch]);
  expect(-Math.cos(start.heading * rad)).toBeGreaterThan(0.8);
  expect(Math.sin(start.heading * rad)).toBeGreaterThan(0.25);
  expect(start.pitch).toBeLessThan(0);
});

for (const [id, x, y, z] of [
  ["R03", librarySouth.x, 5.02, -70.09],
  ["R10", southGate[0], 8.59, southGate[1]],
  ["R12", 110, letterY + 0.342, letterZ - 0.074],
  ["R16", southGate[0], 8.59, southGate[1]],
] as const) {
  test(id + " holds the first view long enough to see the starting landmark", () => {
    const { start, dest } = trailTrip(id, false)!;
    const state = initial(start);
    const tour = guided(state, dest, () => {})!;
    for (let i = 0; i < 90; i++) expect(tour.frame(1 / 60)).toBe(true);
    expect(state.x).toBe(start.x);
    expect(state.z).toBe(start.z);

    // The upper edge of the lettering must be inside the vertical 57° view.
    const distance = (x - state.x) * Math.sin(state.yaw) - (z - state.z) * Math.cos(state.yaw);
    expect(distance).toBeGreaterThan(0);
    const high = Math.atan2(y - surface(state.x, state.z) - 1.7, distance);
    expect(high - state.pitch).toBeLessThan(28.5 * rad);
  });
}

for (const id of ["R03", "R10", "R12", "R16"]) {
  test(id + " shows the whole sign on a phone, then returns to the walking lens", () => {
    const { start, dest } = trailTrip(id, false)!;
    const state = initial(start);
    const tour = guided(state, dest, () => {})!;
    const phone = 390 / 844;
    const horizontal = (vertical: number) =>
      (2 * Math.atan(phone * Math.tan((vertical * rad) / 2))) / rad;
    const minimum = id === "R10" || id === "R16" ? 54 : 72;
    expect(horizontal(tour.fieldOfView(78, phone, false))).toBeGreaterThanOrEqual(minimum);
    expect(tour.fieldOfView(57, 16 / 9, false)).toBe(57);
    expect(tour.fieldOfView(78, phone, true)).toBe(tour.fieldOfView(78, phone, false));
    let last = tour.fieldOfView(78, phone, false);
    for (let i = 0; i < 155; i++) {
      tour.frame(1 / 60);
      const lens = tour.fieldOfView(78, phone, false);
      expect(lens).toBeLessThanOrEqual(last);
      expect(lens).toBeGreaterThanOrEqual(last - 1.5);
      if (i < 90) expect(horizontal(lens)).toBeGreaterThanOrEqual(minimum);
      last = lens;
    }
    expect(last).toBe(78);
    expect(tour.fieldOfView(78, phone, true)).toBe(78);
  });
}
