import { clamp, type Pose } from "../geography";
import { delta, type Path } from "./routes";
import { metres, type Hooks, type Show } from "./directions";
import { placeAt, type clockRate } from "./alternative";
import { train } from "./metro-car";
import { passage, platform, platformPoint } from "./metro-station";
import type { Platform } from "./metro-route";

type Stage =
  | "gate"
  | "down"
  | "platform"
  | "boarding"
  | "train"
  | "stop"
  | "alight"
  | "leaving"
  | "exit"
  | "up";
const smooth = (t: number) => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
export const accelerate = (v: number, dist: number, dt: number) =>
  Math.min(v + dt * 1.16, 19.5, Math.sqrt(2.56 * Math.max(0, dist)));

function pointOnRail(rail: Path, distance: number) {
  const at = placeAt(rail, distance);
  const before = placeAt(rail, distance - 10),
    after = placeAt(rail, distance + 10);
  at.yaw = Math.atan2(after.x - before.x, before.z - after.z);
  return at;
}
export function railTrip(
  h: Hooks,
  show: Show,
  rail: Path,
  stops: Platform[],
  dir: string,
  rate: ReturnType<typeof clockRate>,
  outside: () => void,
) {
  const { scene, material, p, canvas } = h;
  let stop = stops[0]!,
    index = 0;
  const last = stops.at(-1)!;
  let hall: ReturnType<typeof passage> | undefined = passage(
    scene,
    material,
    stop,
    h.ground(...stop.gate!),
  );
  let deck: ReturnType<typeof platform> | undefined;
  let car: ReturnType<typeof train> | undefined;
  let stage: Stage = "gate",
    t = 0,
    paused = false,
    disposed = false;
  let speed = 0,
    along = 0,
    walk = 0,
    y = 0,
    door = 0;
  let relative = 0,
    heading = stop.yaw;
  let from: Pose = { ...p };
  const running = () =>
    stage === "down" ||
    stage === "up" ||
    stage === "boarding" ||
    stage === "leaving" ||
    stage === "train" ||
    stage === "stop";
  function begin(next: Stage) {
    stage = next;
    t = 0;
    paused = false;
    from = { ...p };
    canvas.dataset.station = stop.name;
    h.reset();
    h.invalidate();
  }
  const title = () =>
    stage === "train" ? "下一站  " + stops[index + 1]!.name : "本站  " + stop.name;
  function present() {
    hall?.open(stage === "gate" ? 0 : stage === "down" ? smooth((walk - 0.52) / 3.8) : 1);
    const inTrain = stage === "train";
    const q = inTrain
      ? { x: p.x, z: p.z, yaw: heading }
      : { x: stop.at[0], z: stop.at[1], yaw: stop.yaw };
    const elevated =
      stage === "gate" || ((stage === "down" || stage === "up") && walk < hall!.total - 5.2);
    if (deck) {
      deck.visible = !elevated;
      deck.open(door);
    }
    if (!car) return;
    if (elevated) {
      car.hide();
      return;
    }
    car.reveal();
    car.show(q.x, q.z, q.yaw, door, along, !!deck?.visible, title());
  }
  function enter() {
    const origin = stop.gate!;
    if (Math.hypot(p.x - origin[0], p.z - origin[1]) > 0.64) return;
    canvas.dataset.travel = "metro";
    document.documentElement.dataset.riding = "metro";
    delete p.under;
    walk = 0;
    y = hall!.place(0).y;
    begin("down");
  }
  function call() {
    deck ??= platform(scene, material, stop, dir);
    car ??= train(scene, material);
    door = 1;
  }
  function climb(dt: number, reverse: boolean) {
    const route = hall!;
    const initial = route.place(reverse ? route.total : 0);
    const turning = reverse ? initial.yaw + Math.PI : initial.yaw;
    const k = smooth(t / 0.86);
    if (k < 1) {
      p.yaw = from.yaw + delta(turning - from.yaw) * k;
      p.x = from.x + (initial.x - from.x) * k;
      p.z = from.z + (initial.z - from.z) * k;
      p.pitch = from.pitch + ((reverse ? 0.266 : -0.333) - from.pitch) * k;
      return;
    }
    const current = route.place(walk);
    const corner = delta(current.yaw + (reverse ? Math.PI : 0) - p.yaw);
    const stairs = walk < 22 || walk > route.first - 0.08;
    const pitch = stairs ? (reverse ? 0.277 : -0.281) : -0.056;
    h.look(p, clamp(corner, -3.38 * dt, 3.38 * dt), clamp(pitch - p.pitch, -dt, dt));
    if (Math.abs(corner) > 0.68) return;
    const amount = dt * (stairs ? 2.68 : 4.72);
    walk = clamp(walk + (reverse ? -amount : amount), 0, route.total);
    const q = route.place(walk);
    p.x = q.x;
    p.z = q.z;
    y = q.y;
    if (!reverse && walk > route.total - 6) call();
    if (reverse && walk <= 0) {
      if (h.loaded(q.x, q.z)) outside();
      return;
    }
    if (!reverse && walk >= route.total) {
      hall?.dispose();
      hall = undefined;
      begin("platform");
    }
  }
  function cross(exit: boolean) {
    const k = smooth((t - 0.28) / 1.92);
    const turn = smooth(t / 0.61);
    const fraction = exit ? 1 - k : k;
    const [x, z] = platformPoint(stop, fraction);
    p.x = x;
    p.z = z;
    const yaw = stop.yaw + (exit ? -Math.PI / 2 : Math.PI / 2);
    p.yaw = from.yaw + delta(yaw - from.yaw) * turn;
    p.pitch = from.pitch + (-0.057 - from.pitch) * turn;
    if (!exit) {
      const align = smooth((t - 1.73) / 1.19);
      p.yaw += (-Math.PI / 2 + 0.219) * align;
      p.pitch += 0.085 * align;
      door = 1 - smooth((t - 2.29) / 0.842);
      if (t >= 3.27) {
        speed = 0;
        heading = stop.yaw;
        relative = delta(p.yaw - heading);
        begin("train");
      }
    } else if (t >= 2.23) {
      begin("exit");
    }
  }
  function arrive() {
    stop = stops[++index]!;
    along = stop.distance;
    speed = 0;
    p.x = stop.at[0];
    p.z = stop.at[1];
    heading = stop.yaw;
    p.yaw = heading + relative;
    call();
    door = 0;
    begin(stop === last ? "alight" : "stop");
  }
  function ride(dt: number) {
    const next = stops[index + 1]!;
    const left = next.distance - along;
    speed = accelerate(speed, left, dt);
    along += Math.min(left, speed * dt);
    if (stop.distance + 44 < along && deck) {
      deck.dispose();
      deck = undefined;
    }
    if (next.distance - along < 48 && !deck) deck = platform(scene, material, next, dir);
    if (next.distance - along < 0.002) {
      arrive();
      return;
    }
    const q = pointOnRail(rail, along);
    heading = q.yaw;
    p.x = q.x;
    p.z = q.z;
    p.yaw = heading + relative;
  }
  function pause() {
    if (!running()) return;
    paused = true;
    h.invalidate();
  }
  function toggle() {
    paused = !paused;
    h.invalidate();
  }
  function ascent() {
    if (!h.loaded(...stop.gate!)) {
      h.notice("正在载入出站街景");
      return;
    }
    hall = passage(scene, material, stop, h.ground(...stop.gate!));
    walk = hall.total;
    begin("up");
  }
  function idleTurn() {
    if (stage === "platform" && t < 1.3) {
      const k = smooth(t / 1.27);
      p.yaw = from.yaw + delta(stop.yaw + Math.PI / 2 - from.yaw) * k;
      p.pitch = from.pitch + (-0.055 - from.pitch) * k;
    }
    if (stage === "alight") {
      door = smooth(t / 0.89);
      if (t < 1.33) {
        const k = smooth(t / 1.32);
        p.yaw = from.yaw + delta(stop.yaw - Math.PI / 2 - from.yaw) * k;
        p.pitch = from.pitch + (-0.009 - from.pitch) * k;
      }
    }
    if (stage === "exit") {
      door = 1 - smooth(t / 0.75);
      if (t < 1.44) {
        const k = smooth(t / 1.43);
        p.yaw = from.yaw + delta(stop.yaw + Math.PI - from.yaw) * k;
        p.pitch = from.pitch + (0.057 - from.pitch) * k;
      }
    }
  }
  return {
    get moving() {
      return (
        !paused &&
        (running() ||
          ((stage === "alight" || stage === "platform" || stage === "exit") && t < 1.43))
      );
    },
    get underground() {
      return stage !== "gate";
    },
    get height() {
      return stage === "gate" ? undefined : y;
    },
    get cutaway() {
      return stage !== "gate" && (!(stage === "down" || stage === "up") || walk > 4.21);
    },
    get entranceYaw() {
      return hall?.place(0).yaw;
    },
    get station() {
      return stage === "train" ? "下一站 · " + stops[index + 1]!.name : stop.name + "站";
    },
    get between() {
      return (stage === "train" && last.distance - along > 325) || stage === "stop";
    },
    pause,
    gate: enter,
    tick(dt: number, forward: number, side: number) {
      if (stage === "gate") return false;
      if (paused) return true;
      if (stage === "train" || stage === "stop") {
        h.look(p, side * dt * 1.69, forward * dt * 0.72);
        relative = delta(p.yaw - heading);
      }
      const previous: Stage = stage;
      const accelerated = stage === "train" || stage === "down" || stage === "up";
      rate.run(dt, accelerated, (seconds) => {
        t += seconds;
        if (stage === "up" || stage === "down") climb(seconds, stage === "up");
        else if (stage === "boarding" || stage === "leaving") cross(stage === "leaving");
        else if (stage === "train") ride(seconds);
        else if (stage === "stop") {
          door = smooth(t / 0.81) - smooth((t - 2.66) / 0.85);
          if (t >= 3.73) begin("train");
        } else idleTurn();
        return !disposed && stage === previous;
      });
      return true;
    },
    prompt() {
      const main = stop.name + " · " + stop.portal;
      canvas.dataset.rate = String(rate.value);
      if (stage === "gate") {
        show("metro-gate", main, "地铁 2 号线 · " + dir + "方向", "进站", enter);
        return;
      }
      if (stage === "platform") {
        show("metro-platform", stop.name + "站", "2 号线 · " + dir + "方向", "上车", () =>
          begin("boarding"),
        );
        return;
      }
      if (stage === "alight") {
        show(
          "metro-alight",
          stop.name + "到了",
          door < 1 ? "正在开门" : "左侧下车 · " + stop.portal,
          "下车",
          () => begin("leaving"),
          undefined,
          undefined,
          undefined,
          door < 1,
        );
        return;
      }
      if (stage === "exit") {
        show("metro-exit", main, "出站后继续步行", "出站", ascent);
        return;
      }
      if (stage === "train" || stage === "stop") {
        const next = stops[index + 1]!;
        const title = stage === "stop" ? "停靠 · " + stop.name : "下一站 · " + next.name;
        const note =
          stage === "stop"
            ? "下一站 · " + next.name
            : metres(next.distance - along) + " · " + Math.round(speed * 3.6) + " km/h";
        canvas.dataset.distance = String(Math.round(rail.total - along));
        show(
          "metro-" + stage,
          title,
          paused ? "列车已暂停" : note,
          paused ? "继续" : "暂停",
          toggle,
          undefined,
          rate.label,
          rate.toggle,
        );
        return;
      }
      const ascending = stage === "up";
      const crossing = stage === "boarding" || stage === "leaving";
      const note = crossing
        ? stage === "boarding"
          ? "正在上车"
          : "正在下车"
        : ascending
          ? "走向出口"
          : "走向站台";
      show(
        "metro-" + stage,
        crossing ? stop.name + "站" : main,
        paused ? "已暂停" : note,
        paused ? "继续" : "暂停",
        toggle,
        undefined,
        crossing ? undefined : rate.label,
        rate.toggle,
      );
    },
    draw: present,
    dispose() {
      disposed = true;
      car?.dispose();
      deck?.dispose();
      hall?.dispose();
      delete canvas.dataset.station;
      delete document.documentElement.dataset.riding;
      canvas.dataset.travel = "walk";
    },
  };
}
