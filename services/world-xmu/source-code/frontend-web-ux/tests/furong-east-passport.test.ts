import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { around, legacySites, siteById } from "../../backend-service/social-sites";
import { furongEastGateAt, furongEastGatePlace } from "../src/pages/home/furong-east-gate";
import { furongHomeVisit } from "../src/pages/home/furong-homes";
import { distance, Game, stops, type Point } from "../src/pages/home/game";
import { passportCollection } from "../src/pages/home/numbered-building-presentation";
import { isPassportReference, passportCandidates } from "../src/pages/home/passport-approach";
import { campusMarket, campusMarketAt } from "../src/pages/home/public-places";
import { tunnelZ } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { furongTunnelLandmarkId } from "../src/pages/home/tunnel-progress";
import { walkingArea } from "../src/pages/home/walking-area";
import { walkingLocation } from "../src/pages/home/walking-location";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

let game: Game | undefined;
function campus() {
  if (game) return game;
  const model = new Game();
  const context = new Proxy(
    {
      createImageData: (width: number, height: number) => ({
        data: new Uint8ClampedArray(width * height * 4),
      }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(new Scene(), model, true, new CanvasTexture(canvas))) {
      // Load the live floor, wall and stair collisions.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  game = model;
  return game;
}

const point = (x: number, z: number) => ({ x, z });
const [gateX, gateZ] = furongEastGatePlace.walk;
const street = point(gateX!, gateZ!);
const stair = point(-279.96, -90.91);
const inside = point(-279, -85.1);
const innerWest = point(-298, -81.5);
const homes = [
  ["b389931", point(-273.27, -57.95)],
  ["b389938", point(-198.54, -42.24)],
  ["b389942", point(-243.46, -77.12)],
] as const;

function nearby(model: Game) {
  return around({ ...model.subject, y: model.height }).map(({ site }) => site);
}

function walk(model: Game, start: Point, end: Point) {
  expect(model.teleport(start, 0, 0, 0)).toBe(true);
  const relocations = model.relocations;
  const dt = 1 / 60;
  const route = new WalkingGuide(model, end, true);
  for (let i = 0; i < 1000 && route.state === "planning"; i++) route.update();
  expect(route.state).toBe("ready");
  route.toggleFollow();
  let minX = model.player.x;
  for (let i = 0; i < 2400 && route.following && distance(model.player, end) >= 0.4; i++) {
    const input = route.steer(0, 1, dt, true);
    model.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
    if (i % 5 === 0) route.update();
    minX = Math.min(minX, model.player.x);
  }
  for (let i = 0; i < 60; i++) model.tick(dt, 0, 0, false, false);
  expect(distance(model.player, end)).toBeLessThan(0.4);
  expect(model.relocations).toBe(relocations);
  expect(model.walkingOnGround).toBe(true);
  return minX;
}

test("370 identifies the courtyard gate on either side and keeps the leaves closed", () => {
  const model = campus();
  const place = furongEastGatePlace;
  expect(place.noStamp).toBe(true);
  expect(isPassportReference(place.key)).toBe(true);
  expect(walkClear(model, street, inside)).toBe(false);
  expect(walkClear(model, inside, street)).toBe(false);
  for (const pose of [street, stair, inside]) {
    const access = furongEastGateAt(pose.x, pose.z);
    expect(access?.place).toBe(place);
    expect(access?.side).toBe(pose === inside ? "inside" : "street");
    expect(access?.hint).toContain("铁栏西端");
    expect(model.teleport(pose, 0, 0, 0)).toBe(true);
    expect(walkingLocation(model, walkingArea(model))).toBe(place);
    const raw = nearby(model);
    expect(raw).toContain(siteById("b389942")!);
    expect(passportCandidates(model, raw).sites).toEqual([]);
  }

  for (const [start, side] of [
    [street, "street"],
    [inside, "inside"],
  ] as const) {
    const yaw = Math.atan2(place.x - start.x, start.z - place.z);
    expect(model.teleport(start, yaw, 0, 0)).toBe(true);
    const initialHeight = model.height;
    for (let i = 0; i < 250; i++) model.tick(1 / 60, 0, 1, false, false);
    expect(furongEastGateAt(model.player.x, model.player.z)?.side).toBe(side);
    expect(distance(model.player, place)).toBeLessThan(0.9);
    if (side === "street") expect(model.height).toBeGreaterThan(initialHeight + 0.65);
  }
});

test("370 is reachable from both street ends and the west rail detour is walkable", () => {
  const model = campus();
  walk(model, point(-304, -92), street);
  walk(model, point(-263.71, -104.66), street);
  for (const [, home] of [homes[0], homes[2]]) {
    expect(walk(model, street, home)).toBeLessThan(-301);
  }
  walk(model, inside, innerWest);
  expect(walk(model, innerWest, street)).toBeLessThan(-301);
});

test("Furong 8, 9 and 11 keep their own stamps at the observed frontages", () => {
  const model = campus();
  for (const [key, pose] of homes) {
    expect(model.teleport(pose, 0, 0, 0)).toBe(true);
    const candidates = passportCandidates(model, nearby(model), key);
    expect(candidates.sites).toContain(siteById(key)!);
    expect(candidates.preferred).toBe(siteById(key)!);
    expect(furongEastGateAt(pose.x, pose.z)).toBeUndefined();
  }
  expect(model.teleport(point(-229.3, -106.03), 0, 0, 0)).toBe(true);
  expect(nearby(model)).toContain(siteById("b389942")!);
  expect(passportCandidates(model, nearby(model)).sites).not.toContain(siteById("b389942")!);
});

test("market approach, interior and route focus cannot award a residence stamp", () => {
  const model = campus();
  for (const [key, residence] of [
    ["p391225", "b389897"],
    ["p391226", "b389914"],
  ] as const) {
    const market = campusMarket(key)!;
    const host = siteById(residence)!;
    expect(siteById(key)).toBe(host);
    expect(isPassportReference(key)).toBe(true);
    expect(isPassportReference(residence)).toBe(false);
    for (const [zone, [x, z], floor] of [
      ["approach", market.street, 0],
      ["interior", market.inside, 1],
    ] as const) {
      expect(model.teleport(point(x, z), market.inwardYaw, 0, floor)).toBe(true);
      expect(campusMarketAt(model.player.x, model.player.z)).toEqual({ market, zone });
      expect(nearby(model)).toContain(host);
      expect(passportCandidates(model, nearby(model)).sites).toEqual([]);
    }
    const {
      walk: [x, z],
    } = furongHomeVisit(residence)!;
    expect(model.teleport(point(x, z), 0, 0, 0)).toBe(true);
    const raw = nearby(model);
    expect(campusMarketAt(model.player.x, model.player.z)).toBeUndefined();
    expect(passportCandidates(model, raw, key).sites).toEqual([]);
    expect(passportCandidates(model, raw, residence).sites).toContain(host);
  }
});

test("P360 and P361 keep the archived keys and block awards for selected reference visits", () => {
  const model = campus();
  const entries = [
    ["osm-560033604", point(-151.53, -45.21)],
    ["osm-560033608", point(-198.33, -95.86)],
  ] as const;
  const archived = entries.map(([key]) => siteById(key)!);
  expect(passportCollection(archived, new Set(entries.map(([key]) => key)))).toMatchObject({
    references: archived,
    referenceCollected: 2,
  });
  for (const [key, pose] of entries) {
    expect(model.teleport(pose, 0, 0, 0)).toBe(true);
    const raw = nearby(model);
    const reference = siteById(key)!;
    expect(raw).toContain(reference);
    expect(raw.length).toBeGreaterThan(1);
    expect(passportCandidates(model, raw).sites).not.toContain(reference);
    expect(isPassportReference(key)).toBe(true);
    expect(passportCandidates(model, raw, key).sites).toEqual([]);
  }
});

test("the original tunnel stamp requires walking in the bore, within the existing range", () => {
  const model = new Game();
  const tunnel = stops[furongTunnelLandmarkId]!;
  const stamp = siteById(legacySites[furongTunnelLandmarkId]!)!;
  expect(stamp.key).toBe("s389686");
  for (const pose of [point(-229.3, -106.03), tunnel, point(-196, tunnelZ(-196))]) {
    model.player = { ...pose, yaw: 0 };
    // The last pose is the hill directly over the tunnel centreline.
    model.onOverpass = true;
    expect(model.underground).toBe(false);
    expect(walkingLocation(model, tunnel).name).toBe("思明校区");
    expect(passportCandidates(model, nearby(model)).sites).not.toContain(stamp);
  }
  model.onOverpass = false;
  expect(model.underground).toBe(true);
  expect(walkingLocation(model, walkingArea(model), false)).toBe(tunnel);
  expect(passportCandidates(model, nearby(model))).toEqual({ sites: [stamp], preferred: stamp });
  model.biking = true;
  expect(passportCandidates(model, nearby(model)).sites).toEqual([]);
  model.biking = false;
  model.player = { x: -180, z: tunnelZ(-180), yaw: 0 };
  expect(model.underground).toBe(true);
  expect(nearby(model)).not.toContain(stamp);
  expect(passportCandidates(model, nearby(model)).sites).toEqual([]);
});
