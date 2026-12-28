import type { Object3D, Scene, Vector3 } from "three";
import { furongHall } from "./furong-court";
import { furongSupperLocal, furongSupperStations } from "./furong-supper-plan";
import { terrainHeight } from "./relief";

export const furongSupperWindowName = "Furong · simulated supper window";
const floor = terrainHeight(furongHall.x, furongHall.z) + furongSupperStations.slab;
const visibleWindows = new WeakMap<Scene, { nextProbe: number; window?: Object3D }>();

export function updateFurongSupperWindow(
  scene: Scene,
  eye: Pick<Vector3, "x" | "y" | "z">,
  time: number,
  ordered: boolean,
) {
  if (eye.y < floor - 0.22 || eye.y > floor + 3.58) return false;
  const { u, v } = furongSupperLocal(eye);
  if (Math.abs(u - furongSupperStations.counter.u) > 8 || v < -29 || v > -16) return false;
  let entry = visibleWindows.get(scene);
  if (!entry) visibleWindows.set(scene, (entry = { nextProbe: -Infinity }));
  // The district can mount after the first campus view. Resolve the emitted
  // group from the live scene once and keep it across normal camera movement.
  if (!entry.window && time >= entry.nextProbe) {
    entry.window = scene.getObjectByName(furongSupperWindowName);
    entry.nextProbe = time + 0.25;
  }
  if (!entry.window) return false;
  entry.window.userData.updateSupper(time, ordered);
  return true;
}
