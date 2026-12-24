import { clamp, type Point } from "../geography";
import type * as T from "three";
import { delta } from "./routes";
import { aisle, threshold } from "./aisle";
import { clearPin, metres, type Hooks, type Show } from "./directions";
import { chairPoint, clearRoom, commonView, levelAt, nearSeat, type Level } from "./levels";
import { insideOffice, liftDoor, relative, type Office, type Station } from "./offices";
import { lift } from "./lift";
import { directory, floorMap } from "./directory";
import { reviewed, stamp } from "./logbook";
import type { workstation } from "./workstation";
import type { fitOut } from "./floor-art";

const gap = ([x, z]: Point, [u, v]: Point) => Math.hypot(x - u, z - v);
type Destination = { level: Level; station?: Station; outside?: boolean };
const loading = "正在准备室内场景";
export function officeVisit(
  h: Hooks,
  o: Office,
  menu: HTMLDialogElement,
  show: Show,
  arrived: () => void,
) {
  const { scene, p, canvas, material } = h;
  const one = levelAt(o.id, 1)!;
  let level = one,
    room: ReturnType<typeof fitOut> | undefined;
  const car = lift(scene, o, material);
  let ride: ReturnType<typeof car.ride> | undefined;
  let seat: ReturnType<typeof workstation> | undefined;
  let path: Point[] = [];
  let target: Destination | undefined;
  let exiting = false,
    disposed = false,
    busy = false,
    stalled = 0;
  let centering: "desk" | "room" | undefined;
  let build: typeof fitOut | undefined;
  const position = () => relative(p, o);
  const curb: Point = [0, o.park - o.front];
  const home = () => ({ level: one, outside: true });
  // The lobby is part of the outdoor map. Entering and leaving it on foot
  // never changes the level, so update the available controls at the door.
  function syncControls() {
    const root = document.documentElement.dataset;
    const inside = level !== one || insideOffice(p) === o;
    if (inside) {
      if (root.interior !== level.label) root.interior = level.label;
    } else if (root.interior) delete root.interior;
  }
  function sync() {
    canvas.dataset.floor = level.label;
    canvas.dataset.room = level.name;
    syncControls();
    if (level === one) delete p.level;
    else p.level = level.floor;
    h.invalidate();
  }
  sync();
  function apply(next: Level) {
    if (room) {
      room.dispose();
      room = undefined;
    }
    if (next !== one) room = build!(scene, o, next, material);
    level = next;
    sync();
  }
  function pause() {
    centering = undefined;
    if (!ride) {
      path = [];
      target = undefined;
      stalled = 0;
    }
  }
  function walk(next: Destination) {
    h.reset();
    clearPin();
    pause();
    exiting = !!next.outside;
    target = next;
    const [u, v] = position();
    const outside = level === one && v > -0.48;
    const start = outside ? threshold : ([u, v] as Point);
    if (!next.outside || level !== one) {
      if (outside) {
        if (Math.abs(u) > 0.4 && v > 1.35) path.push([0, Math.max(1.29, v - 3.65)]);
        path.push(threshold);
      }
      const dest =
        next.level !== level
          ? liftDoor
          : next.station
            ? chairPoint(next.station)
            : commonView(level).stop;
      const route = aisle(level, start, dest);
      if (!route.length) {
        pause();
        h.notice("请向过道走一步，再试一次");
        return;
      }
      path.push(...route);
    } else {
      if (!outside) {
        const route = aisle(one, start, threshold);
        if (!route.length) {
          pause();
          h.notice("请先走到过道上");
          return;
        }
        path.push(...route, [0, 1.52]);
      }
      path.push(curb);
    }
    // The previous seat can remain under the pointer until the next
    // animation frame after a dialog closes. Switch the action now.
    prompt();
    h.invalidate();
  }
  function dispatch(next: Destination) {
    if (ride || seat || busy || disposed) return;
    if (next.level === level || build || next.level === one) {
      walk(next);
      return;
    }
    pause();
    busy = true;
    prompt();
    h.invalidate();
    void import("./floor-art")
      .then(({ fitOut }) => {
        if (disposed) return;
        build = fitOut;
        busy = false;
        walk(next);
      })
      .catch(() => {
        busy = false;
        if (!disposed) {
          h.notice("楼层载入失败，请重试");
          h.invalidate();
        }
      });
  }
  function open() {
    if (ride || seat || busy || disposed || menu.open) return;
    pause();
    h.reset();
    directory(
      menu,
      o,
      level,
      (next, s) => dispatch({ level: next, station: s }),
      () => dispatch(home()),
    );
    h.invalidate();
  }
  function leave() {
    if (!seat || seat.leaving) return;
    seat.leave();
    h.reset();
    h.invalidate();
  }
  async function sit(s: Station) {
    if (seat || busy || ride || !h.active() || nearSeat(level, position()) !== s) return;
    h.reset();
    pause();
    busy = true;
    h.invalidate();
    try {
      const { workstation } = await import("./workstation");
      if (disposed || nearSeat(level, position()) !== s) return;
      exiting = false;
      seat = workstation(scene, p, o, level, s, canvas, h.invalidate);
      seat.close.onclick = leave;
      document.documentElement.dataset.desk = "true";
      canvas.dataset.seat = s.id;
      clearPin();
    } catch {
      h.notice("工作台载入失败，请重新坐下");
    } finally {
      busy = false;
      h.invalidate();
    }
  }
  function answer(n: number) {
    if (!seat || seat.moving) return;
    if (seat.choose(n) && !stamp(o.id, level.floor, seat.station.id))
      h.notice("已完成，本次记录仅在当前页面有效");
    h.invalidate();
  }
  function endSeat() {
    seat?.dispose();
    seat = undefined;
    delete document.documentElement.dataset.desk;
    delete canvas.dataset.work;
    delete canvas.dataset.seat;
  }
  function showDesk() {
    if (!seat) return;
    canvas.dataset.work = o.id + "-" + seat.state;
    const title = level.label + " · " + seat.station.id + " 座";
    if (seat.leaving) {
      show("leaving", title, "正在起身", "", leave);
      return;
    }
    if (seat.page !== "任务") {
      show("reading", title + " · " + seat.page, "电脑内为模拟资料", "返回任务", seat.home);
    } else if (seat.state === "done") {
      show("done", "任务完成", o.name + " · " + title, "起身", leave);
    } else if (seat.state === "ready") {
      show(
        "seated",
        title,
        seat.job.title,
        "开始工作",
        () => {
          seat?.start();
          h.invalidate();
        },
        undefined,
        undefined,
        undefined,
        seat.moving,
      );
    } else {
      const [first, second] = seat.job.choices;
      show(
        "working",
        seat.job.title,
        seat.state === "retry" ? seat.job.note : seat.job.prompt,
        first!,
        () => answer(0),
        undefined,
        second,
        () => answer(1),
      );
    }
  }
  function prompt() {
    if (level === one) syncControls();
    const [u, v] = position();
    if (busy) {
      show("loading", o.name, loading, "", pause);
      return;
    }
    if (seat) {
      showDesk();
      return;
    }
    if (ride) {
      show(
        "lift",
        o.name + " · 电梯",
        "前往 " + target!.level.label + " · " + target!.level.name,
        "",
        pause,
      );
      return;
    }
    const stop = () => {
      pause();
      h.reset();
      h.invalidate();
    };
    const next = path[0];
    const angle = (q: Point) => o.angle + Math.atan2(q[0] - u, v - q[1]);
    if (target && next) {
      const lift = level !== target.level;
      const caption = lift
        ? "前往电梯 · " + target.level.label
        : target.outside
          ? "走向楼外"
          : target.station
            ? "走向 " + target.station.id + " 座"
            : "走向" + level.name;
      show(
        lift ? "to-lift" : target.outside ? "exit" : "enter",
        caption,
        o.name + " · " + level.label,
        "停下",
        stop,
        angle(next),
      );
      return;
    }
    if (centering) {
      show(
        "enter",
        o.name,
        level.label + " · 正在转向" + (centering === "desk" ? "工位" : "公区"),
        "停下",
        stop,
      );
      return;
    }
    const near = nearSeat(level, [u, v]);
    const info = level === one ? o.name : level.label + " · " + level.name;
    if (exiting && level === one) {
      show(
        "exit",
        o.name + " · 出楼",
        metres(gap([u, v], curb)) + " 到路边",
        "走到车边",
        () => dispatch(home()),
        angle(curb),
        "楼层工位",
        open,
      );
      return;
    }
    if (near) {
      const done = reviewed(o.id, level.floor, near.id);
      show(
        "desk",
        info,
        level.label + " · " + near.id + " 座" + (done ? " · 已完成" : ""),
        "坐下",
        () => void sit(near),
        undefined,
        "楼层工位",
        open,
      );
      return;
    }
    const a = level.stations[0]!;
    const nearLift = gap([u, v], liftDoor) < 1.39;
    const title = level === one ? o.name : level.label + " · " + level.name;
    const hint = nearLift
      ? "电梯旁 · 选楼层或工位"
      : v > 0 && level === one
        ? "穿过门厅"
        : level.label + " · 5 个工位";
    show(
      level === one ? "enter" : "floor",
      title,
      hint,
      "走向工位",
      () => dispatch({ level, station: a }),
      angle(chairPoint(a)),
      "楼层工位",
      open,
    );
  }
  function tick(dt: number, manual: boolean) {
    if (busy) return true;
    if (seat) {
      seat.move(dt);
      if (seat.ended) {
        endSeat();
        exiting = level === one;
        h.invalidate();
      }
      return true;
    }
    if (ride) {
      if (ride(dt)) {
        const goal = target!;
        target = undefined;
        ride = undefined;
        h.reset();
        walk(goal);
        h.invalidate();
      }
      return true;
    }
    if (manual) {
      if (target || exiting || centering) {
        pause();
        exiting = false;
        h.invalidate();
      }
      return false;
    }
    if (centering) {
      const seat = centering === "desk";
      const [u, v] = position();
      const [x, z] = commonView(level).focus;
      const a = delta(o.angle - p.yaw + (seat ? 0 : Math.atan2(x - u, v - z)));
      const dy = (seat ? -0.169 : -0.026) - p.pitch;
      h.look(p, clamp(a, -dt * 3.48, dt * 3.48), clamp(dy, -dt, dt));
      if (Math.abs(a) < 0.01 && Math.abs(dy) < 0.01) centering = undefined;
      return true;
    }
    if (!target) return false;
    const [u, v] = position();
    const q = path[0]!,
      d = gap([u, v], q);
    if (d < 0.055) {
      path.shift();
      stalled = 0;
      if (path.length) return true;
      if (target.level !== level) {
        const next = target.level;
        ride = car.ride(p, level, next, () => apply(next));
      } else {
        const done = target;
        target = undefined;
        if (done.outside) {
          exiting = false;
          arrived();
        } else {
          centering = done.station ? "desk" : "room";
        }
      }
      h.invalidate();
      return true;
    }
    const turn = delta(o.angle + Math.atan2(q[0] - u, v - q[1]) - p.yaw);
    h.look(p, clamp(turn, -dt * 4.18, dt * 4.18), clamp(-0.08 - p.pitch, -dt, dt));
    // Walk along the corridor vector, allowing the head to finish a turn
    // without rounding off a furniture corner or cutting through a jamb.
    const error = delta(o.angle + Math.atan2(q[0] - u, v - q[1]) - p.yaw);
    if (Math.abs(error) < 0.91)
      h.move(p, Math.cos(error), Math.sin(error), Math.min(d, dt * (v > 8 ? 5 : 3.75)));
    stalled = Math.abs(error) < 0.91 && gap([u, v], position()) < 0.0001 ? stalled + dt : 0;
    if (stalled > 0.66) {
      pause();
      h.notice("前方有障碍，请绕开后继续");
      h.invalidate();
    }
    return true;
  }
  return {
    office: o,
    prompt,
    tick,
    pause,
    open,
    depart() {
      dispatch(home());
    },
    get upstairs() {
      return level !== one;
    },
    get zoom() {
      return level !== one || position()[1] < 0.11;
    },
    map(ctx: CanvasRenderingContext2D) {
      floorMap(ctx, o, level, path, position());
    },
    get height() {
      return ride ? car.height : level.height;
    },
    get obscure() {
      return !!ride && Math.abs(car.height - level.height) > 0.01;
    },
    get basement() {
      return level.floor < 0;
    },
    get locked() {
      return !!seat || !!ride || busy;
    },
    get leaving() {
      return exiting;
    },
    get moving() {
      return !!target || !!ride || !!seat?.moving || !!centering;
    },
    get seated() {
      return !!seat;
    },
    draw(camera: T.PerspectiveCamera) {
      if (room) room.room.visible = !this.obscure;
      seat?.sit(camera);
    },
    walkable(x: number, z: number) {
      if (level === one) return;
      return clearRoom(level, ...relative({ x, z }, o));
    },
    async restore(floor: number) {
      const next = levelAt(o.id, floor);
      if (!next || next === one || !clearRoom(next, ...position())) return false;
      build = (await import("./floor-art")).fitOut;
      apply(next);
      car.arrive(next.height);
      return true;
    },
    key(e: KeyboardEvent) {
      if (!seat) return false;
      if (e.code === "Escape") leave();
      else if (e.code === "Digit1" || e.code === "Digit2") answer(e.code === "Digit1" ? 0 : 1);
      else if (e.code === "ArrowLeft" || e.code === "ArrowRight")
        seat.shift(e.code === "ArrowLeft" ? -1 : 1);
      else return false;
      return true;
    },
    dispose() {
      disposed = true;
      endSeat();
      room?.dispose();
      car.dispose();
      delete p.level;
      delete document.documentElement.dataset.interior;
      delete canvas.dataset.floor;
      delete canvas.dataset.room;
    },
  };
}
