import type { Scene } from "three";
import type { Input } from "./hud";

// Nothing in the classroom is needed while exploring the rest of campus.
export function physicsVisit(input: Input, scene: Scene, wake: () => void) {
  let retry = 0;
  const game = input.g;
  return (dt: number, enabled: boolean) => {
    if (input.physics) {
      input.physics.update(dt, enabled);
      return;
    }
    const { x, z } = game.player;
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
