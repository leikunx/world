import type { Scene } from "three";
import type { Input } from "./hud";

// Entering one building does not download the other building's interactions.
export function haiyunVisit(input: Input, scene: Scene, wake: () => void) {
  let retryReading = 0,
    retryDining = 0;
  const game = input.g;
  return (dt: number, available: boolean) => {
    input.reading?.update(dt, available);
    input.haiyunDining?.update(dt, available);
    if (!available || !game.walkingOnGround) return;
    const { x, z } = game.player;
    if (x < 1041 || x > 1099 || z < -370 || z > -263) return;
    if (!input.reading && Math.hypot(x - 1084, z + 282) < 16 && performance.now() >= retryReading) {
      retryReading = Infinity;
      void import("./reading-hud")
        .then(({ createReadingHud }) => {
          input.reading = createReadingHud(game, input, scene, wake);
          wake();
        })
        .catch((error) => {
          retryReading = performance.now() + 5000;
          console.warn("Reading room controls unavailable", error);
        });
    }
    if (!input.haiyunDining && x <= 1092 && z <= -333 && performance.now() >= retryDining) {
      retryDining = Infinity;
      void import("./haiyun-dining-hud")
        .then(({ createHaiyunDining }) => {
          input.haiyunDining = createHaiyunDining(game, input, scene, wake);
          wake();
        })
        .catch((error) => {
          retryDining = performance.now() + 5000;
          console.warn("Dining hall controls unavailable", error);
        });
    }
  };
}
