import { expect, test } from "bun:test";
import { entrances } from "../src/pages/home/college-steps";
import { fengyuArrival, fengyuArrivalAt } from "../src/pages/home/fengyu-arrivals";
import { hallFlights } from "../src/pages/home/fengyu-plan";
import { terrainHeight } from "../src/pages/home/relief";

const approaches = [
  {
    key: "b382448",
    start: { x: -446.37, z: -67.97 },
    height: hallFlights[0]!.top + 2.4,
    approachRise: 0.95,
  },
  { key: "b382446", start: { x: -458.23, z: -18.88 }, height: 19.5, approachRise: 0.08 },
  {
    key: "b382411",
    start: { x: -581.54, z: 44.76 },
    height: terrainHeight(entrances.nanguang[0], entrances.nanguang[1]) + 4.31,
    approachRise: 0.42,
  },
];

test("the approach hints stay outside the restroom, parcel point and far side of Nanguang", () => {
  for (const { key } of approaches) {
    const arrival = fengyuArrival(key)!;
    expect(fengyuArrivalAt(...arrival.walk)).toBe(key);
    expect(fengyuArrivalAt(...arrival.look)).toBe(key);
    expect(arrival.access.hint).toContain("实地");
  }
  expect(fengyuArrivalAt(-445.1, -68.4)).toBeUndefined();
  expect(fengyuArrivalAt(-422.8, -44.6)).toBeUndefined();
  expect(fengyuArrivalAt(-616.35, 48.63)).toBeUndefined();
  expect(fengyuArrival("p389945")).toBeUndefined();
});
