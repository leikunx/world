import { expect, test } from "bun:test";
import { type Pair } from "../src/pages/home/geography";
import { qunxianPassage } from "../src/pages/home/qunxian-passage";
import { transitNetwork } from "../src/pages/home/transit-path";
import { waitingPoint } from "../src/pages/home/transit-platform";
import {
  westVillageCrossingAhead,
  westVillageCrossings,
  westVillagePedestrianPaths,
  westVillageRoadExposure,
} from "../src/pages/home/west-village-pedestrian";

const asPoint = ([x, z]: Pair) => ({ x, z });
const network = transitNetwork();
const stop = network.stops.get("westBack")!;
const westVillageStopApproach = waitingPoint(stop);

test("West Village counts travel lanes and identifies crossings in both directions", () => {
  const [south, north] = westVillagePedestrianPaths;
  expect(asPoint(south![0]!)).toEqual(qunxianPassage[2]!);
  expect(asPoint(south!.at(-1)!)).toEqual(westVillageStopApproach.point);
  expect(asPoint(north![0]!)).toEqual(westVillageStopApproach.point);

  for (const line of westVillagePedestrianPaths) {
    for (let i = 1; i < line.length; i++) {
      const a = asPoint(line[i - 1]!);
      const b = asPoint(line[i]!);
      const exposure = westVillageRoadExposure(a, b);
      expect(exposure).toBeCloseTo(westVillageRoadExposure(b, a), 5);
      if (!westVillageCrossings.some(([start, end]) => start === line[i - 1] && end === line[i])) {
        expect(exposure).toBe(0);
        expect(westVillageCrossingAhead(a, b)).toBe(false);
        continue;
      }
      expect(exposure).toBeGreaterThan(4);
      expect(westVillageCrossingAhead(a, b)).toBe(true);
      expect(westVillageCrossingAhead(b, a)).toBe(true);
    }
  }

  const laneStart = { x: -1179.3, z: -348.8 };
  const laneEnd = { x: -1164.7, z: -481.3 };
  expect(westVillageRoadExposure(laneStart, laneEnd)).toBeGreaterThan(125);
  expect(westVillageCrossingAhead(laneStart, laneEnd)).toBe(false);
});
