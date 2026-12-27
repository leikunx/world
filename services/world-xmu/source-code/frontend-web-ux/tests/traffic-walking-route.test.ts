import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { directoryPlaces, walkTarget } from "../src/pages/home/campus-index";
import { Game, distance, type Point } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { coachGap } from "../src/pages/home/transit-camera";
import {
  Fleet,
  carBody,
  coachPose,
  overlaps,
  playerBody,
  type Body,
  type Bus,
} from "../src/pages/home/transit-fleet";
import { sample, transitNetwork, type Route } from "../src/pages/home/transit-path";
import { furniture, platformBase } from "../src/pages/home/transit-platform";
import { WalkingGuide } from "../src/pages/home/walking-route";

const elapsedStep = 1 / 60;
const footRadius = 0.34;
const { routes, stops } = transitNetwork();
const aprons = [...stops.values()].map((stop) => ({ stop, ...platformBase(stop) }));
const target54038 = walkTarget(directoryPlaces.find((place) => place.key === "osm-409154038")!);

function service(number: string, to?: string) {
  const route = routes.find(
    (route) =>
      route.line.number === number &&
      route.line.service !== "限行绕行" &&
      (!to || route.destinations[0]?.to === to),
  );
  if (!route) throw new Error(`Missing coach service ${number} ${to ?? ""}`);
  return route;
}

const route47 = service("47");
const sites = [
  {
    name: "厦大西村站",
    lane: route47,
    arc: 3560.49,
    leadOffset: -1,
    playerOffsets: { ahead: 6.25, behind: -7.1, adjacent: 6.25 },
    across: service("1"),
    acrossArc: 1799.5,
    pairOffset: 0,
  },
  {
    name: "西村站北百米",
    lane: service("B11"),
    arc: 4626.4,
    leadOffset: 0,
    playerOffsets: { ahead: 6.25, behind: -6.1, adjacent: 0.25 },
    oncomingEndOffset: -39,
    across: service("198"),
    acrossArc: 706.75,
    pairOffset: -6,
    reviewed: { start: { x: -1155.23, z: -582.59 }, target: target54038 },
  },
  {
    name: "大南路口",
    lane: route47,
    arc: 4452.75,
    leadOffset: 0,
    playerOffsets: { ahead: 14, behind: -8, adjacent: 14 },
    across: service("87", "邮轮母港公交场站"),
    acrossArc: 3339.5,
    pairOffset: -2,
  },
];
const situations = ["head-on", "same direction", "adjacent", "three in a row"] as const;

type CoachSeed = { track: Route; arc: number; speed: number };
type Situation = (typeof situations)[number];
type Site = (typeof sites)[number];

let collisionMap: Game | undefined;
function district() {
  if (collisionMap) return collisionMap;
  const context = new Proxy(
    {
      createImageData: (width: number, height: number) => ({
        data: new Uint8ClampedArray(width * height * 4),
      }),
      measureText: () => ({ width: 1 }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  const game = new Game();
  try {
    for (const _ of worldSections(new Scene(), game, true, new CanvasTexture(canvas))) {
      // Include roadside obstacles, bridges and walk surfaces from every section.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  for (const stop of stops.values()) game.obstacles.push(...furniture(stop));
  collisionMap = game;
  return collisionMap;
}

const point = ({ x, z }: Point) => ({ x, z });
function solidCoach(bus: Bus, x: number, z: number, radius: number, height = 0) {
  return (
    !bus.away &&
    Math.abs(bus.pose.x - x) <= 7 + radius &&
    Math.abs(bus.pose.z - z) <= 7 + radius &&
    coachGap(bus, x, terrainHeight(x, z) + height, z, radius, height > 0) < 0
  );
}

function playerAt(start: Point, target: Point, fleet: Fleet) {
  const map = district();
  const game = new Game();
  game.obstacles = map.obstacles;
  game.footbridge = map.footbridge;
  game.bridges = map.bridges;
  game.walks = map.walks;
  game.kerbHeight = (x, z) => {
    for (const { stop, y, slope } of aprons) {
      const dx = x - stop.x;
      const dz = z - stop.z;
      if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue;
      const u = dx * stop.dx + dz * stop.dz;
      const v = dz * stop.dx - dx * stop.dz;
      if (Math.abs(u) <= (stop.flag ? 0.665 : 4.19) && Math.abs(v) <= (stop.flag ? 0.28 : 1.28))
        return y + slope * u;
    }
  };
  const yaw = Math.atan2(target.x - start.x, start.z - target.z);
  game.player = { ...point(start), yaw };
  game.view = yaw;
  game.busAt = (x, z, radius, height) =>
    fleet.nearby(x, z, 7 + radius).some((bus) => solidCoach(bus, x, z, radius, height));
  return game;
}

function seededFleet(seeds: CoachSeed[]) {
  const fleet = new Fleet([...new Set(seeds.map(({ track }) => track))]);
  fleet.buses.length = 0;
  for (const [index, { track, arc, speed }] of seeds.entries()) {
    const nextCall = track.calls.findIndex((call) => call.s >= arc);
    fleet.buses.push({
      index,
      runs: [track],
      run: 0,
      track,
      s: arc,
      previous: arc,
      speed,
      next: nextCall < 0 ? track.calls.length : nextCall,
      wait: 0,
      away: 0,
      scale: 1,
      pose: coachPose(track, arc, 1),
      calls: 0,
      trips: 0,
    });
  }
  fleet.invalidatePositions();
  return fleet;
}

function approach(site: Site, situation: Situation) {
  const chasing = situation === "same direction";
  const adjacent = situation === "adjacent";
  const convoy = situation === "three in a row";
  const { lane, arc } = site;
  // The player starts in the lane with clearance from the bumper. This
  // exercises a live obstruction even when the route prefers the sidewalk.
  const { ahead, behind, adjacent: abreast } = site.playerOffsets;
  const startOffset = adjacent ? abreast : chasing ? behind : ahead;
  const targetOffset = chasing
    ? 48
    : situation === "head-on"
      ? (site.oncomingEndOffset ?? -50)
      : -50;
  const { start, target } = (convoy && site.reviewed) || {
    start: point(sample(lane, arc + startOffset)),
    target: point(sample(lane, arc + targetOffset)),
  };
  const primary = arc + (adjacent ? site.pairOffset : chasing ? site.leadOffset : 0);
  const seeds: CoachSeed[] = [{ track: lane, arc: primary, speed: chasing ? 0.4 : 2.8 }];
  if (adjacent) seeds.push({ track: site.across, arc: site.acrossArc, speed: 1.8 });
  if (convoy) {
    for (const offset of [12, 24]) seeds.push({ track: lane, arc: arc - offset, speed: 2.8 });
  }
  return { start, target, seeds };
}

function coachesOverlap(buses: Bus[]) {
  return buses.some((bus, i) =>
    buses.slice(i + 1).some((other) => !bus.away && !other.away && overlaps(bus.pose, other.pose)),
  );
}

function advanceCoaches(fleet: Fleet, users: Body[] | (() => Body[])) {
  const before = fleet.buses.map((bus) => (!bus.away ? point(bus.pose) : undefined));
  fleet.advance(elapsedStep, users);
  return fleet.buses.map((bus, i) => {
    const previous = before[i];
    return previous && !bus.away ? distance(previous, bus.pose) : 0;
  });
}

function blocksLeg(bus: Bus, from: Point, aim: Point) {
  const gap = distance(from, aim);
  for (let meters = 0.55; meters <= Math.min(gap, 6); meters += 0.35) {
    const t = meters / gap;
    if (solidCoach(bus, from.x + (aim.x - from.x) * t, from.z + (aim.z - from.z) * t, footRadius))
      return true;
  }
  return false;
}

function replay(site: Site, situation: Situation) {
  const { start, target, seeds } = approach(site, situation);
  const fleet = seededFleet(seeds);
  const control = seededFleet(seeds);
  const game = playerAt(start, target, fleet);
  const car = carBody(game.car.x, game.car.z, game.car.yaw);
  const users = () => [car, playerBody(game.player, game.trafficHeight, false)];
  const guide = new WalkingGuide(game, target, true);
  const initialClear = !game.solid(start.x, start.z, footRadius) && !coachesOverlap(fleet.buses);
  for (let frame = 0; frame < 1500 && guide.state === "planning"; frame++) guide.update();
  const routeStart = guide.state;
  const initialRemaining = guide.remaining;
  guide.toggleFollow();

  const blocked = new Set<number>();
  const coaches = fleet.buses.map((bus) => ({
    line: bus.track.line.number,
    start: point(bus.pose),
    distance: 0,
    yielded: 0,
    nearest: Infinity,
  }));
  const unopposedDistance = new Float64Array(coaches.length);
  const redirects: {
    time: number;
    type: "side step" | "replan";
    before: number;
    remaining: number;
    position: Point;
  }[] = [];
  let lastRemaining = initialRemaining;
  let sideStep: { time: number; before: number; position: Point } | undefined;
  let previousPosition = start;
  let anchor = start;
  let frames = 0;
  let lastMotion = 0;
  let longestStall = 0;
  let travel = 0;
  let waits = 0;
  let busContacts = 0;
  let solidContacts = 0;
  let offGround = 0;
  let overlapsBetweenCoaches = 0;
  let wasPlanning = false;
  const messages = new Set<string>();
  for (
    ;
    frames < 140 / elapsedStep && guide.following && distance(game.player, target) > 0.4;
    frames++
  ) {
    const aim = guide.aim;
    let occupied = false;
    for (const bus of fleet.buses) {
      const coach = coaches[bus.index]!;
      if (bus.away) continue;
      coach.nearest = Math.min(coach.nearest, distance(game.player, bus.pose));
      if (aim && blocksLeg(bus, game.player, aim)) {
        blocked.add(bus.index);
        occupied = true;
      }
    }
    // Keep W down even while the guide yields, takes a side step or searches.
    const beforeSteering = guide.remaining;
    const motion = guide.steer(0, 1, elapsedStep, false);
    const afterSteering = guide.remaining;
    if (occupied && motion?.x === 0 && motion.y === 0) waits++;
    if (aim !== guide.aim && beforeSteering !== undefined && afterSteering !== undefined) {
      if (sideStep) redirects.push({ ...sideStep, type: "side step", remaining: beforeSteering });
      sideStep = {
        time: frames * elapsedStep,
        before: beforeSteering,
        position: point(game.player),
      };
    }
    game.tick(elapsedStep, motion?.x ?? 0, motion?.y ?? 1, false, false);
    const player = game.player;
    if (game.busAt?.(player.x, player.z, footRadius, 0)) busContacts++;
    wasPlanning ||= guide.state === "planning";
    guide.update();
    const advances = advanceCoaches(fleet, users);
    const unopposed = advanceCoaches(control, [car]);
    for (const [index, coach] of coaches.entries()) {
      coach.distance += advances[index]!;
      unopposedDistance[index] = unopposedDistance[index]! + unopposed[index]!;
      coach.yielded = Math.max(coach.yielded, unopposedDistance[index]! - coach.distance);
    }
    if (coachesOverlap(fleet.buses)) overlapsBetweenCoaches++;
    if (game.busAt?.(player.x, player.z, footRadius, 0)) busContacts++;
    if (game.solid(player.x, player.z, footRadius)) solidContacts++;
    if (!game.walkingOnGround) offGround++;
    const moved = distance(previousPosition, player);
    travel += moved;
    previousPosition = point(player);
    if (distance(anchor, player) > 0.25) {
      anchor = point(player);
      lastMotion = frames;
    }
    longestStall = Math.max(longestStall, (frames - lastMotion) * elapsedStep);
    const remaining = guide.remaining;
    // The HUD keeps the prior distance until the player starts moving sideways.
    if (sideStep && remaining !== undefined && distance(sideStep.position, player) >= 0.03) {
      redirects.push({ ...sideStep, type: "side step", remaining });
      sideStep = undefined;
    }
    const planReady = wasPlanning && guide.state === "ready";
    if (planReady && remaining !== undefined && lastRemaining !== undefined) {
      redirects.push({
        time: frames * elapsedStep,
        type: "replan",
        before: lastRemaining,
        remaining,
        position: point(player),
      });
    }
    if (planReady) wasPlanning = false;
    if (remaining !== undefined) lastRemaining = remaining;
    if (guide.statusMessage) messages.add(guide.statusMessage);
  }
  if (sideStep && lastRemaining !== undefined) {
    redirects.push({ ...sideStep, type: "side step", remaining: lastRemaining });
  }
  return {
    site: site.name,
    situation,
    start,
    target: point(target),
    end: point(game.player),
    initialClear,
    routeStart,
    initialRemaining,
    remaining: lastRemaining,
    arrivalGap: distance(game.player, target),
    elapsed: frames * elapsedStep,
    longestStall,
    travel,
    waitSeconds: waits * elapsedStep,
    blocked: [...blocked],
    coaches,
    busContacts,
    solidContacts,
    offGround,
    overlapsBetweenCoaches,
    relocations: game.relocations,
    redirects,
    messages: [...messages],
  };
}

for (const site of sites) {
  for (const situation of situations) {
    test(`10-D · ${site.name} · ${situation} keeps a held forward input moving safely`, () => {
      const result = replay(site, situation);
      const evidence = JSON.stringify(result);
      if (process.env.WORLD_XMU_TRAFFIC_TRACE) console.log(evidence);
      expect(result.initialClear, evidence).toBe(true);
      expect(result.routeStart, evidence).toBe("ready");
      expect(result.blocked.length, evidence).toBeGreaterThan(0);
      expect(result.waitSeconds, evidence).toBeGreaterThan(0);
      expect(
        result.coaches.every((coach) => coach.distance > 1 && coach.nearest < 42),
        evidence,
      ).toBe(true);
      if (situation !== "same direction") {
        expect(
          result.coaches.some((coach) => coach.yielded > 0.5),
          evidence,
        ).toBe(true);
      }
      expect(result.longestStall, evidence).toBeLessThan(4);
      expect(
        result.relocations +
          result.offGround +
          result.solidContacts +
          result.busContacts +
          result.overlapsBetweenCoaches,
        evidence,
      ).toBe(0);
      expect(result.travel, evidence).toBeGreaterThan(distance(result.start, result.target) - 0.5);
      expect(result.arrivalGap, evidence).toBeLessThanOrEqual(0.4);
      // Recovery near a coach should add a few metres, not send the walker
      // around the block. Allow roughly two coach lengths and clearance.
      for (const redirect of result.redirects) {
        expect(redirect.remaining - redirect.before, evidence).toBeLessThan(25);
      }
    });
  }
}
