import { pedestrians } from "@libraries/xmu-traveler/pedestrians";
import { Vector3, type PerspectiveCamera } from "three";
import { walkers } from "./people-paths";
import { surface, type State } from "./navigation";
import { inField } from "./field-plan";

export function schoolDay(mobile: boolean) {
  const { people, step } = walkers();
  const draw = pedestrians(
    people.length,
    (x, z) => {
      if (inField(x, z)) return surface(x, z) + 0.007;
      return surface(x, z);
    },
    mobile,
  );
  draw.root.name = "校园 · 路上的人";
  const sight = new Vector3();
  let clock = 0,
    last = 0;
  return {
    root: draw.root,
    update(time: number, st: State, camera: PerspectiveCamera) {
      const dt = last ? Math.min(0.12, Math.max(0, time - last)) : 0;
      last = time;
      clock += dt;
      step(dt, st.x, st.z);
      draw.update(people, clock, camera, innerHeight);
      const near = people.filter((p) => {
        const x = p.x - st.x,
          z = p.z - st.z;
        const d = x * x + z * z;
        if (d > (mobile ? 25 : 38) ** 2) return false;
        sight.set(p.x, surface(p.x, p.z) + 0.9, p.z).project(camera);
        return sight.z > -1 && sight.z < 1 && Math.abs(sight.x) < 1.05 && Math.abs(sight.y) < 1.15;
      });
      return near.length;
    },
  };
}
