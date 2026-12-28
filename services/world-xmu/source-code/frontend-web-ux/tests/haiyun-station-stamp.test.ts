import { expect, test } from "bun:test";
import { simingSites } from "../../backend-service/social-server";
import { around, siteById } from "../../backend-service/social-sites";
import { locationOf } from "../src/pages/home/campus-link";
import { teachingGate } from "../src/pages/home/east-plan";
import { distance, Game } from "../src/pages/home/game";
import { gatePoint } from "../src/pages/home/gates";
import { distanceToSegment } from "../src/pages/home/geography";
import { haiyunCampusCrossing, haiyunCampusGate } from "../src/pages/home/haiyun-campus-gate";
import { createHaiyunClassWalk } from "../src/pages/home/haiyun-class-walk";
import {
  HAIYUN_STATION_STAMP_KEY,
  haiyunStationStampPorches,
  inHaiyunStationStampArea,
} from "../src/pages/home/haiyun-station-stamp";
import { passportArrivalSite, passportCandidates } from "../src/pages/home/passport-approach";
import { road } from "../src/pages/home/relief";
import { transitNetwork } from "../src/pages/home/transit-path";
import { beside, furniture, waitingPoint } from "../src/pages/home/transit-platform";

const station = siteById(HAIYUN_STATION_STAMP_KEY)!;
const campusGate = siteById(haiyunCampusGate.key)!;
const { stops } = transitNetwork();
const east = stops.get("zeng")!;
const west = stops.get("zengBack")!;
const softwareGate = { x: 987.9, z: 477.9 };
const parkInside = { x: 1009.39, z: 479.97 };
const oldEastWait = { x: 974.53, z: 460.88 };

function candidates(game: Game, cached = false) {
  const { x, z } = game.subject;
  const sites = around({ x, z, y: game.height }).map(({ site }) => site);
  if (cached && !sites.includes(station)) sites.push(station);
  return passportCandidates(game, sites);
}

test("both shelter aprons retain the existing 293 stamp at their real waiting positions", () => {
  expect(station.key).toBe("p389913");
  expect(station.name).toBe("曾厝垵西路站");
  const game = new Game();
  for (const shelter of [east, west]) {
    game.obstacles.push(...furniture(shelter));
    for (const point of [
      waitingPoint(shelter, -1).point,
      waitingPoint(shelter).point,
      beside(shelter, 0, -0.45),
    ]) {
      expect(game.clearFootstep(point.x, point.z)).toBe(true);
      game.player = { ...point, yaw: 0 };
      expect(inHaiyunStationStampArea(point.x, point.z)).toBe(true);
      expect(simingSites.near(station.key, locationOf(game))).toBe(true);
      const { preferred, sites } = candidates(game);
      expect(preferred).toBe(station);
      expect(passportArrivalSite(station.key, sites)).toBe(station);
    }
  }
});

test("the shelter bounds exclude the road, zebra, separate gate and park interior", () => {
  const [, , a, b] = road(127162296);
  // The shelters lie along this straight 9 m carriageway segment.
  for (const [index, shelter] of [east, west].entries()) {
    const { start, end, halfWidth } = haiyunStationStampPorches()[index]!;
    for (const u of [-halfWidth, 0, halfWidth])
      for (const v of [start, end]) {
        const { x, z } = beside(shelter, u, v);
        expect(distanceToSegment(x, z, a!, b!)).toBeGreaterThan(4.5);
      }
  }
  const game = new Game();
  const crossing = [11.68, 15.48, 20.8].flatMap((v) =>
    [-2.7, 0, 2.7].map((u) => gatePoint(teachingGate, u, v)),
  );
  for (const point of [
    oldEastWait,
    beside(east, 3.85, -1.42),
    beside(east, 0, -2.25),
    beside(west, 0, -2.25),
    beside(east, 4.5, 0),
    beside(west, -4.5, 0),
    haiyunCampusGate,
    ...crossing,
    { x: 967.94, z: 477.14 },
    { x: 972.73, z: 478.27 },
    { x: 985.1, z: 478.8 },
    softwareGate,
    { x: 989, z: 479 },
    parkInside,
  ]) {
    const message = `(${point.x}, ${point.z})`;
    game.player = { ...point, yaw: 0 };
    expect(inHaiyunStationStampArea(point.x, point.z), message).toBe(false);
    expect(simingSites.near(station.key, locationOf(game)), message).toBe(false);
    expect(candidates(game).sites, message).not.toContain(station);
    expect(passportArrivalSite(station.key, candidates(game, true).sites), message).toBeUndefined();
  }

  game.player = { ...oldEastWait, yaw: 0 };
  expect(createHaiyunClassWalk(game).start()).toBe(true);
});

test("riding or flying on the shelter coordinates cannot grant the station stamp", () => {
  const game = new Game();
  game.player = { ...waitingPoint(east).point, yaw: 0 };
  const motion = locationOf(game);
  for (const mode of ["bike", "car", "boat", "flight", "chute"] as const)
    expect(simingSites.near(station.key, { ...motion, mode }), mode).toBe(false);
  game.biking = true;
  expect(candidates(game, true).sites).not.toContain(station);
});

for (const sprint of [false, true]) {
  test(`293 and 142 prompts follow their approaches at ${sprint ? "sprint" : "walk"} speed`, () => {
    const northEnd = waitingPoint(east).point;
    const southEnd = waitingPoint(east, -1).point;
    const { campus, station: street } = haiyunCampusCrossing;
    const routes = [
      { points: [haiyunCampusGate, campus, street, parkInside], prompts: [campusGate, undefined] },
      {
        points: [northEnd, southEnd, street, softwareGate, parkInside],
        prompts: [station, undefined],
      },
      {
        points: [parkInside, softwareGate, street, southEnd, northEnd],
        prompts: [undefined, station],
      },
    ];
    for (const { points, prompts } of routes) {
      const game = new Game();
      game.obstacles.push(...furniture(east), ...furniture(west));
      game.player = { ...points[0]!, yaw: 0 };
      const stationOrGate = () => {
        const motion = locationOf(game);
        const { sites, preferred } = candidates(game, true);
        expect(sites.includes(station)).toBe(simingSites.near(station.key, motion));
        expect(sites.includes(campusGate)).toBe(simingSites.near(campusGate.key, motion));
        const stamp = sites.find((site) => site === station || site === campusGate);
        if (stamp) expect(preferred).toBe(stamp);
        return stamp;
      };
      const transitions = [stationOrGate()];
      for (const point of points.slice(1)) {
        for (let frame = 0; frame < 600 && distance(game.player, point) > 0.15; frame++) {
          game.view = Math.atan2(point.x - game.player.x, game.player.z - point.z);
          game.tick(1 / 60, 0, 1, sprint, false);
          const stamp = stationOrGate();
          if (stamp !== transitions.at(-1)) transitions.push(stamp);
        }
        expect(distance(game.player, point)).toBeLessThanOrEqual(0.15);
      }
      expect(transitions).toEqual(prompts);
    }
  });
}
