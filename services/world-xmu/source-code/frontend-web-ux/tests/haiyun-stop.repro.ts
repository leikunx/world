// Independent stop-distance diagnostic. Run directly with Bun.
// First arrival and rest after release are deliberately reported separately.
import { distance, type Point, type Game } from "../src/pages/home/game";
import { sportsPoint } from "../src/pages/home/sports-coordinates";
import { campusGame } from "./campus-fixture";

function station(name: string, u: number, v: number) {
  const [x, z] = sportsPoint(u, v);
  return { name, x, z };
}

// Fixed game inputs from the apartment side to the red track.
// These do not provide real-world elevations, scale or a stair count.
const route = [
  station("apartment", -66, 283.07),
  station("bend", -46.04, 287.76),
  station("middle", -36, 288.36809),
  station("turn", -18, 289.46609),
  station("drain", -8.14, 290.06755),
  station("foot", -7, 290.13709),
  station("crossing", -2.69, 290.4),
  station("kerb", 1.47, 290.4),
  station("approach", 3.12, 290.4),
  station("stone-a", 4.38, 290.4),
  station("stone-b", 5.07, 290.4),
  station("stone-c", 5.76, 290.4),
  station("platform", 6.86, 290.4),
  station("strip", 8.24, 290.4),
  station("track", 13.5, 290.4),
];
const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z);

function check(game: Game, initial: number) {
  const { x, z } = game.player;
  if (
    !Number.isFinite(x + z + game.height + game.speed) ||
    game.relocations !== initial ||
    !game.walkingOnGround ||
    game.onOverpass ||
    game.underground ||
    game.falling ||
    game.footSupport?.floor ||
    game.solid(x, z, 0.34)
  )
    throw Error("Invalid walking state");
}

let failed = 0;
for (const high of [false, true]) {
  const game = campusGame(high);
  for (const hz of [30, 60, 90, 120])
    for (const reverse of [false, true]) {
      const path = reverse ? route.slice().reverse() : route;
      const first = path[0]!;
      game.reset();
      if (!game.walkTo(first, bearing(first, path[1]!)) || distance(game.player, first) > 0.001)
        throw Error("Start moved");
      const initial = game.relocations,
        dt = 1 / hz;
      check(game, initial);
      for (const goal of path.slice(1)) {
        let frames = 0;
        while (distance(game.player, goal) > 0.045) {
          if (++frames > hz * 60) throw Error("Blocked at " + goal.name);
          const turn = bearing(game.player, goal) - game.view;
          const strength = Math.min(1, 4 * distance(game.player, goal));
          game.tick(dt, strength * Math.sin(turn), strength * Math.cos(turn), false, false);
          check(game, initial);
        }
        // On the 60 Hz outbound leg pause at every station. The other legs
        // use uninterrupted approaches and release only at the destination.
        if ((reverse || hz !== 60) && goal !== path.at(-1)) continue;
        const point = { ...game.player },
          arrival = distance(point, goal),
          speed = game.speed;
        for (let i = 0; i < Math.ceil(0.8 * hz); i++) {
          game.tick(dt, 0, 0, false, false);
          check(game, initial);
        }
        const drift = distance(game.player, point),
          rest = distance(game.player, goal);
        console.log(
          JSON.stringify({ high, hz, reverse, station: goal.name, arrival, speed, drift, rest }),
        );
        if (rest > 0.12) failed++;
      }
    }
}
if (failed) {
  console.error(failed + " stops outside the 0.12 game-unit radius after release.");
  process.exitCode = 1;
}
