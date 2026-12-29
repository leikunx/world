import { expect, test } from "bun:test";
import { Raycaster, Vector3 } from "three";
import { terrainHeight } from "../src/pages/home/relief";
import { sportsPoint } from "../src/pages/home/sports-coordinates";
import { WalkSurfaces } from "../src/pages/home/walk-surfaces";
import { walkingSurvey } from "../src/pages/home/walking-route";
import { staticRays } from "./camera-occlusion";
import { campusScene } from "./campus-fixture";

// Dataset 321, HY-AP06. Include the joints themselves, the last centimetre
// of each tread and the exposed ground either side of the painted chute.
for (const high of [false, true]) {
  test(
    "Haiyun tread joints, tree surrounds and track shoulder support the visible foot, high=" + high,
    () => {
      const { game, scene } = campusScene(high);
      const plan = walkingSurvey(game);
      const [cx, cz] = sportsPoint(9, 288.5);
      // A saved walk can first open a serialized neighbourhood.
      const region = plan.walks!.region(cx - 32, cz - 32, 64);
      const restored = WalkSurfaces.restore(JSON.parse(JSON.stringify(region)));
      const cast = staticRays(scene.children);
      const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 2.5);
      function check(u: number, v: number) {
        const [x, z] = sportsPoint(u, v);
        expect(game.walkTo({ x, z }, 0)).toBe(true);
        expect(Math.hypot(game.player.x - x, game.player.z - z)).toBeLessThan(0.001);
        const foot = game.height;
        const local =
          restored.sample(x, z)?.y ?? restored.pavingHeight(x, z) ?? terrainHeight(x, z);
        expect(local).toBeCloseTo(foot, 6);
        ray.ray.origin.set(x, foot + 0.56, z);
        const face = cast(ray)[0]!.point.y;
        expect(Math.abs(face - foot), [u, v, foot, face].join(",")).toBeLessThan(0.04);
      }
      for (const [u, v] of [
        [4.05, 290],
        [4.73, 278],
        [5.41, 271],
        [5.41, 307],
        [5.41, 283],
      ] as const) {
        for (const dx of [-0.001, 0, 0.001, 0.34, 0.67]) check(u + dx, v);
      }
      for (const v of [269.6, 299.8, 305.45]) {
        for (const side of [-1, 1]) {
          check(2.55 + side * 0.575, v + 0.62);
          check(2.95, v + side * 0.607);
        }
      }
      for (const u of [8.93, 8.975, 9.015]) check(u, 269);
      for (const u of [9.92, 13.5, 16.345]) {
        for (const v of [305.1, 307.23, 309.1]) check(u, v);
      }
      check(10, 286.6);
    },
  );
}
