import { expect, test } from "bun:test";
import { Game } from "../src/pages/home/game";
import { dragonBoat } from "../src/pages/home/mural-catalog";
import { muralY, wallPoint } from "../src/pages/home/mural-space";
import { tunnelFloor } from "../src/pages/home/relief";
import {
  furongTunnelKey,
  tunnelDirectoryStop,
  tunnelDirectoryStops,
} from "../src/pages/home/tunnel-directory";

test("each tunnel mouth starts above ground and enters the bore by walking forward", () => {
  const game = new Game();
  for (const key of ["furong-tunnel-west", "furong-tunnel-east"]) {
    const stop = tunnelDirectoryStop(key)!;
    const [x, z] = stop.walk;
    const [lookX, lookZ] = stop.look;
    const yaw = Math.atan2(lookX - x, z - lookZ);

    expect(stop.surface).toBe("ground");
    expect(game.walkTo({ x, z }, yaw, stop.pitch)).toBe(true);
    expect(game.underground).toBe(false);
    expect(game.player.x).toBeCloseTo(x, 3);
    expect(game.player.z).toBeCloseTo(z, 3);
    expect(game.solid(x, z, 0.34)).toBe(false);

    for (let frame = 0; frame < 360 && !game.underground; frame++)
      game.tick(1 / 60, 0, 1, false, false);

    expect(game.underground).toBe(true);
    expect(game.height).toBeCloseTo(tunnelFloor, 3);
    expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
  }
});

test("the mural meeting spot is clear of the wall and faces the dragon boat underground", () => {
  const game = new Game();
  const stop = tunnelDirectoryStop("furong-tunnel-murals")!;
  const [x, z] = stop.walk;
  const [lookX, lookZ] = stop.look;
  const [boatX, , boatZ] = wallPoint(dragonBoat, 0.5, muralY);
  const yaw = Math.atan2(lookX - x, z - lookZ);

  expect(stop.surface).toBe("bore");
  expect(Math.hypot(lookX - boatX, lookZ - boatZ)).toBeLessThan(0.05);
  expect(Math.hypot(x - boatX, z - boatZ)).toBeGreaterThan(5);
  expect(game.walkTo({ x, z }, yaw, stop.pitch)).toBe(true);
  expect(game.underground).toBe(true);
  expect(game.height).toBeCloseTo(tunnelFloor, 3);
  expect(game.player.x).toBeCloseTo(x, 3);
  expect(game.player.z).toBeCloseTo(z, 3);
  expect(game.solid(x, z, 0.34)).toBe(false);
});

test("the official tunnel entry remains distinct from the unstamped directory stops", () => {
  expect(tunnelDirectoryStop(furongTunnelKey)).toBeUndefined();
  expect(new Set(tunnelDirectoryStops.map((stop) => stop.key)).size).toBe(3);
  expect(tunnelDirectoryStops.map((stop) => stop.noStamp)).toEqual([true, true, true]);
});
