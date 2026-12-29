import type { PerspectiveCamera, Scene } from "three";
import type { Footpath, Point } from "./footpaths";
import { pedestrians } from "./pedestrians";
import { walkers as laneWalkers } from "./walkers";

type Ground = (x: number, z: number) => number | null;

export function visitorLanes(
  footpaths: readonly Footpath[],
  elevation: (x: number, z: number) => number,
) {
  const walkers = () => laneWalkers(footpaths);

  function visitors(scene: Scene, camera: PerspectiveCamera, ground: Ground) {
    const { people, step } = walkers();
    const mobile = matchMedia("(pointer:coarse)").matches;
    const floor = (x: number, z: number) => {
      const base = elevation(x, z);
      if ((camera.position.x - x) ** 2 + (camera.position.z - z) ** 2 > 35 ** 2) return base + 0.35;
      const h = ground(x, z);
      return h == null || Math.abs(h - base) > 1.6 ? base + 0.35 : h;
    };
    const draw = pedestrians(people.length, floor, mobile);
    draw.root.visible = false;
    scene.add(draw.root);
    let clock = 0;
    return {
      hide() {
        draw.root.visible = false;
      },
      update(dt: number, player: Point) {
        step(dt, player);
        clock += dt;
        draw.root.visible = true;
        camera.updateProjectionMatrix();
        draw.update(people, clock, camera, innerHeight);
      },
    };
  }

  return { walkers, visitors };
}
