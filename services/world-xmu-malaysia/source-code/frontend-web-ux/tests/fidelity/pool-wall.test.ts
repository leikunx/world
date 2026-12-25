import { expect, test } from "bun:test";
import { swimmingPool } from "../../src/indoor/pool";
import { accessible } from "../../src/indoor/motion";

const room = swimmingPool("151");
const signs = room.pieces.filter((p) => p.form === "panel" && p.z < -28);
const label = (word: string) => signs.find((p) => p.text?.includes(word));
const station = room.stations.find((p) => p.photo === "VT141")!;
const viewBearing = (x: number, z: number) =>
  ((Math.atan2(x - station.x, station.z - z) + station.yaw) * 180) / Math.PI + 54;

test("the rear pool wall distinguishes 307 first aid from 306 training", () => {
  const first = label("FIRST AID");
  const training = label("SWIMMING");
  expect(first?.text).toContain("307");
  expect(training?.text).toContain("306");
  expect(first!.x).toBeLessThan(training!.x);
  expect(signs.some((p) => p.text?.includes("LIFEGUARD"))).toBe(false);
  expect(Math.abs(viewBearing(training!.x, training!.z) + 28.83)).toBeLessThan(5);
});
test("both blue approaches lead to the correct changing lobby and stop at its threshold", () => {
  const runners = room.pieces
    .filter((p) => p.finish === "blueCloth" && p.y < 0.02 && p.d > 3 && p.z < -26)
    .sort((a, b) => a.x - b.x);
  expect(runners).toHaveLength(2);
  const points = [-71.634, 0.631]; // VT141 navigation markers, degrees right from the panorama centre
  for (const [i, b] of runners.entries()) {
    expect(Math.abs(viewBearing(b.x, -30.99) - points[i]!)).toBeLessThan(5);
    for (let z = -25.9; z > -30.48; z -= 0.075) expect(accessible(room, b.x, z)).toBe(0);
    expect(accessible(room, b.x, -31)).toBeNull();
    expect(accessible(room, b.x, -31.85)).toBeNull();
  }
  const male = signs.find((p) => p.text === "MEN");
  const female = signs.find((p) => p.text === "WOMEN");
  expect(male?.x).toBeGreaterThan(runners[0]!.x);
  expect(male?.x).toBeLessThan(label("FIRST AID")!.x);
  expect(female?.x).toBeLessThan(runners[1]!.x);
  expect(female?.x).toBeGreaterThan(label("SWIMMING")!.x);
});
