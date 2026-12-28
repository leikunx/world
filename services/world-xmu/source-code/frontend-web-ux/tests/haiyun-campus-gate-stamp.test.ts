import { expect, test } from "bun:test";
import { simingSites } from "../../backend-service/social-server";
import { around, siteById } from "../../backend-service/social-sites";
import { table } from "../../backend-service/social-table";
import { teachingGate } from "../src/pages/home/east-plan";
import { Game } from "../src/pages/home/game";
import { gatePoint } from "../src/pages/home/gates";
import { haiyunCampusGate } from "../src/pages/home/haiyun-campus-gate";
import {
  haiyunCampusGatePorch,
  haiyunCampusGateStampApproach,
  haiyunCampusGateStampKey,
} from "../src/pages/home/haiyun-campus-gate-stamp";
import { passportArrivalSite, passportCandidates } from "../src/pages/home/passport-approach";
import { transitNetwork } from "../src/pages/home/transit-path";
import { waitingPoint } from "../src/pages/home/transit-platform";

const key = haiyunCampusGateStampKey;
const gateSite = siteById(key)!;
const gatePose = (u: number, v: number) => gatePoint(teachingGate, u, v);

function footPose(game: Game, x: number, z: number) {
  game.player = { x, z, yaw: 0 };
  return {
    x,
    z,
    y: game.height,
    yaw: 0,
    speed: 0,
    mode: "foot",
    avatar: "lanyu",
    skin: 0,
    electric: false,
  } as const;
}

test("the campus gate keeps its existing stamp key and one shared gate approach", () => {
  expect(key).toBe("b392913");
  expect(gateSite.name).toBe("海韵园校门");
  expect(table.porches[key]).toEqual(haiyunCampusGatePorch);
  expect(gateSite.walkX).toBe(haiyunCampusGate.x);
  expect(gateSite.walkZ).toBe(haiyunCampusGate.z);
});

test("the gate approach and threshold allow the stamp on foot", () => {
  const game = new Game();
  const target = haiyunCampusGate;
  for (const { x, z } of [
    { x: 957.78, z: 474.02 }, // gate apron in the review
    { x: 951.5, z: 474.79 }, // between the booth and post
    target,
    { x: target.x + 0.39, z: target.z },
    { x: target.x - 0.39, z: target.z },
    { x: target.x, z: target.z + 0.39 },
    { x: target.x, z: target.z - 0.39 },
  ]) {
    const point = footPose(game, x, z);
    expect(haiyunCampusGateStampApproach(x, z)).toBe(true);
    expect(simingSites.near(key, point)).toBe(true);
    const nearby = around(point).map(({ site }) => site);
    const valid = passportCandidates(game, nearby);
    expect(valid.preferred).toBe(gateSite);
    expect(passportArrivalSite(key, valid.sites)).toBe(gateSite);
    game.biking = true;
    expect(passportCandidates(game, nearby).sites).not.toContain(gateSite);
    game.biking = false;
  }
});

test("the old stop, both bus approaches and the crossing cannot grant the gate stamp", () => {
  const game = new Game();
  for (const { x, z } of [
    { x: 974.53, z: 460.88 }, // 293 station shelter
    { x: 977.9, z: 472.25 }, // queued buses at the crossing
    { x: 972.39, z: 473.96 }, // reported false stamp on the crossing
    { x: 964.9, z: 469.59 }, // previous gate waypoint at the other shelter
    { x: 943.6, z: 474.9 }, // farther into campus
    gatePose(0, 11.68), // first crossing stripe from the campus side
    gatePose(5.21, 0.23), // inside booth footprint
    gatePose(-6.86, 0.09), // opposite post
  ]) {
    const point = footPose(game, x, z);
    const message = `(${x}, ${z})`;
    expect(haiyunCampusGateStampApproach(x, z), message).toBe(false);
    expect(simingSites.near(key, point), message).toBe(false);
    const nearby = around(point).map(({ site }) => site);
    expect(nearby, message).not.toContain(gateSite);
    const stale = passportCandidates(game, [...nearby, gateSite], key);
    expect(stale.sites, message).not.toContain(gateSite);
    expect(passportArrivalSite(key, stale.sites), message).toBeUndefined();
  }
  const { x, z } = waitingPoint(transitNetwork().stops.get("zeng")!).point;
  const shelter = footPose(game, x, z);
  expect(around(shelter).map(({ site }) => site.key)).toContain("p389913");
});

test("the server accepts only an on-foot pose for the campus gate stamp", () => {
  const { x, z } = haiyunCampusGate;
  const point = footPose(new Game(), x, z);
  expect(simingSites.near(key, point)).toBe(true);
  for (const mode of ["bike", "car", "boat", "flight", "chute"] as const) {
    expect(simingSites.near(key, { ...point, mode }), mode).toBe(false);
  }
});
