import { acrossGallery, exitRoute } from "./school-route";
import { type State, footstep, initial, nearest } from "./navigation";
import { type Place, type Point, type TourLook, places, rad } from "./site";
import { itinerary } from "./path";
import { turn } from "./controls";

export function guided(
  st: State,
  stop: Place | undefined,
  toast: (t: string) => void,
  onArrival?: (place: Place) => void,
) {
  let remaining = stop ? 1 : places.length;
  let target = stop ?? places[(places.indexOf(nearest(st)) + 1) % places.length]!;
  let steps: Point[] = [];
  let resting = 0;
  let stopIndex = 0,
    lookTime = 0;
  const hold = 2.4;
  let look: TourLook | undefined;

  // Preserve the eye position. Widen just enough for the inscription, then
  // ease back to the regular lens while the walker is still standing still.
  function fieldOfView(normal: number, aspect: number, reduced: boolean) {
    const width = look?.[3];
    if (!width || lookTime <= 0) return normal;
    const fit = (2 * Math.atan(Math.tan((width * rad) / 2) / aspect)) / rad;
    if (fit <= normal) return normal;
    const arrive = stopIndex === 0 ? 1 : (hold - lookTime) / 0.55;
    const t = reduced ? 1 : Math.min(1, arrive, lookTime / 0.85);
    return normal + (Math.min(118, fit) - normal) * t * t * (3 - 2 * t);
  }
  function showStop() {
    look = target.looks?.get(stopIndex);
    if (!look) return;
    lookTime = hold;
    toast(look[2]);
  }
  let leaving = 0;
  let entering = 0;
  // Distance along the passage, rather than a line through intervening
  // walls. Cache the whole segments, updating just the active leg per frame.
  let tail = 0;
  function waypoint() {
    if (!target.trail) return;
    const [x, z] = steps[0] ?? [target.x, target.z];
    return { x, z, metres: Math.hypot(st.x - x, st.z - z) + tail };
  }
  function plan() {
    // Follow the chosen entrances and turns on the classroom and lakeside
    // tours, including the visitor’s choice of steps or ramp.
    if (target.trail) {
      steps = [...target.trail, [target.x, target.z]];
      stopIndex = 0;
      showStop();
      tail = 0;
      for (let i = 1; i < steps.length; i++) {
        const [x, z] = steps[i - 1]!,
          [u, v] = steps[i]!;
        tail += Math.hypot(u - x, v - z);
      }
      return true;
    }
    const nearby = acrossGallery(st, target);
    if (nearby) {
      steps = nearby;
      leaving = 0;
      entering = steps.length;
      return true;
    }
    const exit = exitRoute(st);
    // Walk the destination's own aisle and stair path in reverse. The
    // outdoor metre grid ends at the lower landing, never under a desk.
    const descent = target.rise === undefined ? [] : exitRoute(initial(target));
    if (!exit || !descent || (target.rise && !descent.length)) {
      toast("没有找到楼内通路，请换个起点");
      return false;
    }
    const arrival: Point[] = [[target.x, target.z], ...descent];
    // Two trips in the same stairwell meet before reaching the ground.
    // Compare from the bottom: identical x/z repeat on every storey.
    let shared = 0;
    while (shared < exit.length && shared < arrival.length) {
      const a = exit[exit.length - 1 - shared]!;
      const b = arrival[arrival.length - 1 - shared]!;
      if (a[0] !== b[0] || a[1] !== b[1]) break;
      shared++;
    }
    let outdoors: Point[] = [];
    if (shared) {
      exit.length -= shared - 1;
      arrival.length -= shared;
    } else {
      const from = exit.at(-1);
      const [x, z] = arrival.pop()!;
      const goal = descent.length ? { ...target, x, z } : target;
      const pts = itinerary(from ? { x: from[0], z: from[1] } : st, goal);
      if (!pts?.length) {
        toast("此处没有通路，请换个起点");
        return false;
      }
      outdoors = pts;
    }
    leaving = exit.length;
    entering = arrival.length;
    steps = [...exit, ...outdoors, ...arrival.reverse()];
    return true;
  }
  function frame(dt: number) {
    if (look && lookTime > 0) {
      lookTime -= dt;
      const [heading, pitch] = look;
      st.yaw = turn(st.yaw + turn(heading * rad - st.yaw) * Math.min(1, dt * 4.8));
      st.pitch += (pitch * rad - st.pitch) * Math.min(1, dt * 4);
      return true;
    }
    if (resting > 0) {
      resting -= dt;
      st.pitch += (target.pitch * rad - st.pitch) * Math.min(1, dt * 4);
      st.yaw = turn(st.yaw + turn(target.heading * rad - st.yaw) * Math.min(1, dt * 4.8));
      if (resting <= 0) {
        if (--remaining === 0) {
          if (stop) onArrival?.(stop);
          toast(stop ? "已到达 · " + target.name : "环校漫游结束");
          return false;
        }
        target = places[(places.indexOf(target) + 1) % places.length]!;
        if (!plan()) return false;
      }
      return true;
    }
    if (!steps.length) {
      resting = stop ? 1.15 : 2.61;
      toast("到达 · " + target.name);
      return true;
    }
    const [x, z] = steps[0]!;
    const d = Math.hypot(x - st.x, z - st.z);
    const theta = Math.atan2(x - st.x, st.z - z);
    const delta = turn(theta - st.yaw);
    st.yaw = turn(st.yaw + Math.sign(delta) * Math.min(Math.abs(delta), 2.66 * dt));
    const descending = leaving > 0 && st.rise > 0;
    const enteringWing = steps.length <= entering;
    const climbing = enteringWing && st.rise < (target.rise ?? 0);
    const pitch = descending ? -0.267 : climbing ? 0.18 : 0.061;
    st.pitch += (pitch - st.pitch) * Math.min(1, dt * 3.5);
    function arrived() {
      steps.shift();
      if (target.trail && steps.length) {
        const [u, v] = steps[0]!;
        tail = Math.max(0, tail - Math.hypot(u - x, v - z));
      }
      if (target.looks) {
        stopIndex++;
        showStop();
      }
      if (leaving) leaving--;
    }
    if (d < 0.00001) {
      arrived();
      return true;
    }
    if (Math.abs(delta) > 1.1) return true;
    const speed = descending || climbing ? 3.4 : leaving || enteringWing ? 4.5 : 6.8;
    const step = Math.min(1, (dt * speed * (1 - 0.26 * Math.abs(delta))) / d);
    const count = Math.max(1, Math.ceil((d * step) / (target.looks ? 0.075 : 0.14)));
    const a = st.x,
      b = st.z;
    for (let i = 1; i <= count; i++) {
      const t = (step * i) / count;
      const nx = t === 1 ? x : a + (x - a) * t,
        nz = t === 1 ? z : b + (z - b) * t;
      if (!footstep(st, nx, nz)) {
        toast("前方有障碍，漫游已暂停");
        return false;
      }
    }
    if (step === 1) arrived();
    return true;
  }
  return plan() ? { frame, destination: () => target, waypoint, fieldOfView } : undefined;
}
