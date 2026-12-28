import { expect, test } from "bun:test";
import { simingSites } from "../../backend-service/social-server";
import { around, siteById } from "../../backend-service/social-sites";
import { Game } from "../src/pages/home/game";
import { northMeeting } from "../src/pages/home/north-meetings";
import { passportArrivalSite, passportCandidates } from "../src/pages/home/passport-approach";

const homes = [10, 11].map((index) => ({
  door: northMeeting(index)!,
  site: siteById("north-" + index)!,
}));

function facing(x: number, z: number, lookX: number, lookZ: number) {
  return Math.atan2(lookX - x, z - lookZ);
}

type Pose = readonly [label: string, x: number, z: number, view: number, height?: number];

function expectNoHomeStamp(game: Game, [label, x, z, view, height]: Pose) {
  game.player = { x, z, yaw: view };
  const point = { x, z, y: height ?? game.height };
  const nearby = around(point).map(({ site }) => site);
  for (const { site } of homes) {
    expect(nearby, label).not.toContain(site);
    expect(
      simingSites.near(site.key, {
        ...point,
        yaw: view,
        speed: 0,
        skin: 0,
        avatar: "changfeng",
        mode: "foot",
        electric: false,
      }),
      label,
    ).toBe(false);
  }

  // Cover the recorded view and turning directly towards either house.
  const views = [view, ...homes.map(({ door }) => facing(x, z, door.lookX, door.lookZ))];
  for (const bearing of views) {
    game.view = bearing;
    expect(passportCandidates(game, nearby), label).toEqual({ sites: [] });
    for (const { site } of homes) {
      // A previous frame can still carry a candidate while the player moves.
      const candidates = passportCandidates(game, [...nearby, site], site.key);
      expect(candidates, label).toEqual({ sites: [] });
      expect(passportArrivalSite(site.key, candidates.sites), label).toBeUndefined();
    }
  }
}

test("386 street views and the closed gate never offer the neighbouring home stamps", () => {
  const game = new Game();
  const poses: Pose[] = [
    ["18 street approach", 1079.86, -134.08, -7.21581230145984],
    ["18 street view 01", 1077.85, -132.3, -6.923312301459844],
    ["18 street view 02", 1073, -130.22, -6.308312301459841],
    ["18 street view 03", 1081.21, -136.28, -7.530812301459836],
    ["18 street view 05", 1077.63, -135.44, -7.200812301459836],
    ["17 inside the barrier", 1072.97, -140.16, 0],
    ["17 inside the barrier after walking forward", 1072.5, -139.81, 0],
    ["17 inside looking back towards the gate", 1069.4, -143.51, 0],
  ];
  for (const pose of poses) expectNoHomeStamp(game, pose);
});

test("the public street and external stairs stay outside the housing passport approaches", () => {
  const game = new Game();
  const poses: Pose[] = [
    ["18 walking towards the street stairs", 1087.17, -142.7, -5.363312301459837],
    ["18 road next to building 11", 1096.11, -149.51, -5.363312301459837],
    ["18 turn at the street stairs", 1104.15, -155.04, -7.778312301459843],
    ["18 foot of the stairs", 1102.98, -154.74, -6.8858123014598345],
    ["18 first treads", 1100.15, -159.13, -6.855812301459835, 17],
    ["18 raised walkway", 1099.29, -160.48, -6.855812301459835, 18],
    ["18 turn on the upper landing", 1098.68, -161.6, -8.295812301459833, 18],
    ["18 back on the street", 1102.96, -155.39, -6.885812301459831],
  ];
  for (const pose of poses) expectNoHomeStamp(game, pose);
});

test("both housing stamps remain available when facing their own modeled porch", () => {
  const game = new Game();
  for (const { door, site } of homes) {
    const { x, z, lookX, lookZ } = door;
    const view = facing(x, z, lookX, lookZ);
    game.player = { x, z, yaw: view };
    game.view = view;
    const point = { x, z, y: game.height };
    const nearby = around(point).map(({ site }) => site);
    expect(
      simingSites.near(site.key, {
        ...point,
        yaw: view,
        speed: 0,
        skin: 0,
        avatar: "changfeng",
        mode: "foot",
        electric: false,
      }),
    ).toBe(true);
    const candidates = passportCandidates(game, nearby);
    expect(candidates).toEqual({ sites: [site], preferred: site });
    expect(passportArrivalSite(site.key, candidates.sites)).toBe(site);
    game.view += Math.PI;
    expect(passportCandidates(game, nearby).sites).not.toContain(site);
  }
});
