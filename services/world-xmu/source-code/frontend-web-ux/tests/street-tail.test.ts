import { expect, test } from "bun:test";
import { distance, Game } from "../src/pages/home/game";
import { coachPose, Fleet, overlaps, playerBody } from "../src/pages/home/transit-fleet";
import { transitNetwork } from "../src/pages/home/transit-path";

const route = transitNetwork().routes.find(
  (r) => r.line.number === "B11" && r.calls.some((c) => c.id === "south"),
)!;

// Walk starts from the mixed fleet's first B11 approach to Danan. Capture
// the arc and speed before W, not the pose that trapped the walker.
for (const [hz, s, speed, x, z, yaw] of [
  [60, 4087.272627, 5.096197, -755.535116, -519.756246, 6.139012],
  [60, 4098.516467, 3.720892, -740.662834, -528.732632, 5.067138],
  [60, 4098.895207, 3.853892, -740.682407, -528.603523, 5.04313],
  [30, 4099.287246, 3.986892, -740.682407, -528.603523, 5.04313],
  [60, 4116.232735, 3.954818, -738.645413, -549.720123, 3.947381],
] as const) {
  test("a walker can turn and back out beside B11 at " + s + " m", () => {
    const fleet = new Fleet([route], [], [], () => 1);
    const bus = fleet.buses[0]!;
    bus.s = bus.previous = s;
    bus.speed = speed;
    bus.next = route.calls.filter((c) => c.s < s).length;
    bus.pose = coachPose(route, s, bus.scale);
    expect(bus.pose.width).toBe(1.335);
    expect(bus.pose.half).toBe(5.285);

    const game = new Game();
    game.player = { x, z, yaw };
    game.view = yaw;
    game.busAt = (u, v, r, h) => fleet.blocksPoint(u, v, r, h);
    expect(game.clearFootstep(x, z)).toBe(true);
    // At 60 Hz the first traffic update is due on the next frame.
    if (hz === 60) for (let i = 0; i < 6; i++) fleet.advance(1 / hz);

    let contact = false;
    let blocked = false;
    function hold(frames: number, forward: number) {
      for (let i = 0; i < frames; i++) {
        const p = { ...game.player };
        const arc = bus.s;
        for (let j = 0; j < 60 / hz; j++) game.tick(1 / 60, 0, forward, false, false);
        const foot = playerBody(game.player, game.trafficHeight, false);
        fleet.advance(1 / hz, [foot]);
        if (bus.away || bus.s < arc || bus.s - arc > 1.221 || distance(p, foot) > 4.36 / hz)
          throw Error("discontinuous movement");
        const draw = bus.previous + (bus.s - bus.previous) * fleet.fraction;
        contact ||= overlaps(bus.pose, foot) || overlaps(coachPose(route, draw, bus.scale), foot);
        blocked ||= fleet.blocksPoint(foot.x, foot.z, 0.34, 0);
      }
    }

    hold(Math.round(1.12 * hz), 1);
    hold(3 * hz, 0);
    const near = { ...game.player };
    const stopped = bus.s;
    expect(distance(near, { x, z })).toBeGreaterThan(3);
    expect(distance(near, bus.pose)).toBeLessThan(6);
    expect(bus.speed).toBe(0);
    hold(Math.round(1.2 * hz), -1);
    const retreat = (x - game.player.x) * Math.sin(yaw) - (z - game.player.z) * Math.cos(yaw);
    expect(retreat).toBeGreaterThan(1);
    expect(distance(game.player, near)).toBeGreaterThan(4.5);
    hold(10 * hz, 0);
    expect(bus.s - stopped).toBeGreaterThan(15);
    expect(contact).toBe(false);
    expect(blocked).toBe(false);
    expect(game.relocations).toBe(0);
  });
}
