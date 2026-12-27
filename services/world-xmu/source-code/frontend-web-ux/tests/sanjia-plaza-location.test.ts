import { expect, test } from "bun:test";
import { Game, stops } from "../src/pages/home/game";
import { atSanjiaPlaza, sanjiaPlazaName } from "../src/pages/home/sanjia-plaza-location";
import { walkingArea } from "../src/pages/home/walking-area";
import { walkingLocation } from "../src/pages/home/walking-location";

test("the six review scenes and the stationary hill use physical walking labels", () => {
  const game = new Game();
  for (const [x, z, name] of [
    [-502.65, -90.99, sanjiaPlazaName], // Ring, 13-arcs-look.
    [-506.18, -167.77, "芙蓉湖"], // 13-f1-route, log 2.
    [-513.91, -9.09, "思明校区"], // 13-cai-route, log 1.
    [-594.82, -59.6, "思明校区"], // 13-food-route, log 0.
    [-518.13, 49.54, "思明校区"], // 13-cheng-route, log 0.
    [-523.72, 101.02, "思明校区"], // 13-p6-route, log 0.
    [-451.19, 48.97, "思明校区"], // 13-journal-rest and 13-yellow-start.
    [-489.05, -100.43, sanjiaPlazaName], // Stone, 13-rock.
  ] as const) {
    game.player = { x, z, yaw: 0 };
    expect(walkingLocation(game, walkingArea(game)).name).toBe(name);
  }
});

test("the east paving and north road differ even at the same distance from the marker", () => {
  expect(atSanjiaPlaza(-480.9, -100.99)).toBe(true);
  expect(atSanjiaPlaza(-495.79, -111.29)).toBe(false);
  const game = new Game();
  game.player = { x: -493.5, z: -112.9, yaw: 0 };
  const nearest = stops[game.nearest()]!;
  expect(nearest.name).toBe(sanjiaPlazaName);
  expect(walkingLocation(game, nearest, true).name).toBe("思明校区");
  expect(walkingLocation(game, nearest, false).name).toBe("思明校区");
});

test("containing areas and other travel labels retain their precedence", () => {
  const game = new Game();
  game.player = { x: -608.57, z: -38.68, yaw: 0 };
  const modeledArea = {
    name: "南光林间石阶",
    en: "Nanguang Woodland Steps",
    outline: [
      [-611, -40],
      [-606, -40],
      [-606, -36],
      [-611, -36],
    ] as [number, number][],
  };
  game.areas = [modeledArea];
  expect(stops[game.nearest()]!.name).toBe(sanjiaPlazaName);
  expect(walkingLocation(game, walkingArea(game))).toBe(modeledArea);
  expect(walkingLocation(game, stops[1]!, false)).toBe(stops[1]!);
});
