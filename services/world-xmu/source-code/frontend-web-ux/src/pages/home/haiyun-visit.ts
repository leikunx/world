import type { WebGLRenderer, Scene } from "three";
import type { Input } from "./hud";

// Entering one building does not download the other building's interactions.
export function haiyunVisit(input: Input, scene: Scene, renderer: WebGLRenderer, wake: () => void) {
  let retryReading = 0,
    retryDining = 0;
  const game = input.g;
  let retryLap = 0;
  let doorView: ReturnType<typeof import("./haiyun-door-view").createHaiyunDoorView> | undefined;
  let retryDoor = 0;
  return (dt: number, available: boolean) => {
    doorView?.update(available && !input.navigation?.following, input.arrivalKey);
    input.lap?.update(performance.now(), available);
    input.reading?.update(dt, available);
    input.haiyunDining?.update(dt, available);
    if (!available || !game.walkingOnGround) return;
    const { x, z } = game.player;
    if (
      !doorView &&
      x >= 925 &&
      x <= 1360 &&
      z >= -750 &&
      z <= -365 &&
      performance.now() >= retryDoor
    ) {
      retryDoor = Infinity;
      void import("./haiyun-door-view")
        .then(({ createHaiyunDoorView }) => {
          doorView = createHaiyunDoorView(game, document.getElementById("hud")!, wake);
          wake();
        })
        .catch((error) => {
          retryDoor = performance.now() + 5000;
          console.warn("Entrance view unavailable", error);
        });
    }
    // Import the lap detector on approach to the running oval. The photo
    // renderer is needed only after a completed lap and an explicit click.
    if (
      !input.lap &&
      x > 1240 &&
      x < 1415 &&
      z < -525 &&
      z > -670 &&
      performance.now() >= retryLap
    ) {
      retryLap = Infinity;
      void import("./haiyun-lap-hud")
        .then(({ createHaiyunLapHud }) => {
          input.lap = createHaiyunLapHud(game, input, wake, async (result) => {
            const { captureHaiyunLapPhoto } = await import("./haiyun-lap-photo");
            return captureHaiyunLapPhoto(scene, renderer, result);
          });
          wake();
        })
        .catch((error) => {
          retryLap = performance.now() + 5000;
          console.warn("Track controls unavailable", error);
        });
    }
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
