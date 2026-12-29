// Run directly with Bun. Keep the same downward ray and strict threshold as
// haiyun-approach.test.ts while extending the walk beyond the centre line.
import { Raycaster, Vector3 } from "three";
import { distance, type Point } from "../src/pages/home/game";
import { sportsLocal, sportsPoint } from "../src/pages/home/sports-coordinates";
import { staticRays } from "./camera-occlusion";
import { campusScene } from "./campus-fixture";

function at(u: number, v: number): Point {
  const [x, z] = sportsPoint(u, v);
  return { x, z };
}

// Local game coordinates. An exact tile joint is a separate diagnostic from
// a broad mismatch on the verge. Neither observation measures real stairs.
const walks = [
  ["centre", at(3.67, 290.4), at(8.4, 290.4)],
  ["outside bend", at(13.5, 305.6), at(13.5, 308.8)],
  ["tree rim", at(1.37, 270.24), at(3.69, 270.24)],
  ["tile joint", at(3.67, 283), at(8.4, 283)],
  ["beside joint", at(3.67, 283.02), at(8.4, 283.02)],
] as const;

let failures = 0;
for (const high of [false, true]) {
  const { game, scene } = campusScene(high);
  const cast = staticRays(scene.children);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 2.5);
  for (const [name, a, b] of walks)
    for (const reverse of [false, true]) {
      const start = reverse ? b : a;
      const goal = reverse ? a : b;
      const yaw = Math.atan2(goal.x - start.x, start.z - goal.z);
      game.reset();
      if (!game.walkTo(start, yaw) || distance(game.player, start) > 0.005) {
        throw Error("Cannot start " + name);
      }
      const placed = game.relocations;
      let frames = 0,
        missed = 0,
        run = 0,
        longest = 0;
      let worst: { u: number; v: number; foot: number; face: number; error: number } | undefined;
      while (frames < 360) {
        const { x, z } = game.player;
        if (
          game.relocations !== placed ||
          game.solid(x, z, 0.34) ||
          !game.walkingOnGround ||
          game.footSupport?.floor
        ) {
          throw Error("Invalid walk " + name);
        }
        const foot = game.height;
        ray.ray.origin.set(x, foot + 0.56, z);
        const hit = cast(ray)[0];
        if (!hit || !Number.isFinite(hit.point.y) || !Number.isFinite(foot))
          throw Error("Missing contact " + name);
        const face = hit.point.y;
        const error = Math.abs(face - foot);
        if (!worst || error > worst.error) {
          const [u, v] = sportsLocal(x, z);
          worst = { u, v, foot, face, error };
        }
        if (error >= 0.04) {
          missed++;
          longest = Math.max(longest, ++run);
        } else run = 0;
        frames++;
        const remaining = distance(game.player, goal);
        if (remaining < 0.045) break;
        const turn = Math.atan2(goal.x - x, z - goal.z) - game.view;
        const amount = Math.min(1, remaining * 3);
        game.tick(1 / 60, amount * Math.sin(turn), amount * Math.cos(turn), false, false);
      }
      if (distance(game.player, goal) >= 0.12) throw Error("Did not reach end of " + name);
      console.log(JSON.stringify({ name, high, reverse, frames, missed, longest, worst }));
      if (missed) failures++;
    }
}
if (failures) {
  console.error(
    failures + " walks exceeded the surface tolerance. Expected every absolute error < 0.04.",
  );
  process.exitCode = 1;
}
