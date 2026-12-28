import type { Scene } from "three";
import type { Input } from "./hud";

// Nothing in the classroom is needed while exploring the rest of campus.
export function physicsVisit(input: Input, scene: Scene, wake: () => void) {
  let retry = 0,
    retryWalk = 0,
    retrySeat = 0;
  const game = input.g;
  return (dt: number, enabled: boolean) => {
    const { x, z } = game.player;
    input.classWalk?.update(enabled);
    input.class202?.update(enabled);
    if (enabled && game.walkingOnGround) {
      const now = performance.now();
      if (!input.classWalk && now >= retryWalk && Math.hypot(x - 974.503, z - 460.526) < 20) {
        retryWalk = Infinity;
        void import("./haiyun-class-walk-hud")
          .then(({ createHaiyunClassWalkHud }) => {
            input.classWalk = createHaiyunClassWalkHud(game, wake);
            wake();
          })
          .catch((error) => {
            retryWalk = performance.now() + 5000;
            console.warn("Classroom walk unavailable", error);
          });
      }
      if (
        !input.class202 &&
        now >= retrySeat &&
        x > 890 &&
        x < 924 &&
        z > 422 &&
        z < 456 &&
        game.footSupport?.floor === 2
      ) {
        retrySeat = Infinity;
        void import("./haiyun-202-hud")
          .then(({ createHaiyun202Hud }) => {
            input.class202 = createHaiyun202Hud(input, wake);
            wake();
          })
          .catch((error) => {
            retrySeat = performance.now() + 5000;
            console.warn("Classroom seat unavailable", error);
          });
      }
    }
    if (input.physics) {
      input.physics.update(dt, enabled);
      return;
    }
    if (
      !enabled ||
      x < 1116 ||
      x > 1131 ||
      z < -318 ||
      z > -300 ||
      game.footSupport?.floor !== 2 ||
      performance.now() < retry
    )
      return;
    retry = Infinity;
    void import("./physics-hud")
      .then(({ createPhysicsHud }) => {
        input.physics = createPhysicsHud(game, input, scene, wake);
        wake();
      })
      .catch((error) => {
        retry = performance.now() + 5000;
        console.warn("Classroom visit unavailable", error);
      });
  };
}
