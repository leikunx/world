import { place, near, jsonAsset, wrap, clamp, type Place, type Saved } from "./places";
import { box, button, close, modal, toast, el, ui, toggle, svg } from "./ui";
import type { Motion } from "./movement";
import type { Point } from "./map";
export type Waypoints = {
  journeys: { name: string; places: number[] }[];
  edges: { from: number; to: number; points: Point[] }[];
};
const position = ([x, y]: Point) => ({ x, y });
export function track(data: Waypoints, index: number, reverse = false) {
  const trip = data.journeys[index];
  const ids = reverse ? [...trip.places].reverse() : trip.places;
  const path: Point[] = [];
  const stops = new Map<number, number>();
  for (let i = 1; i < ids.length; i++) {
    const start = ids[i - 1],
      end = ids[i];
    const segment =
      data.edges.find((e) => e.from === start && e.to === end)?.points ??
      data.edges
        .find((e) => e.from === end && e.to === start)
        ?.points.slice()
        .reverse();
    if (!segment) throw Error("Missing route");
    path.push(...segment.slice(i === 1 ? 0 : 1));
    stops.set(path.length - 1, end);
  }
  const distances = new Float64Array(path.length);
  for (let i = path.length - 2; i >= 0; i--)
    distances[i] = distances[i + 1] + near(position(path[i]), position(path[i + 1]));
  return { ids, path, stops, distances, name: trip.name };
}
export function tours(
  p: Saved,
  m: Motion,
  arrive: (p: Place) => Promise<void>,
  redraw: () => void,
) {
  const bar = box(ui, "tour glass");
  bar.hidden = true;
  const label = box(bar, "tour-copy");
  const title = el(label, "strong"),
    remaining = el(label, "small");
  let files: Waypoints,
    trip: ReturnType<typeof track> | undefined,
    rev = false,
    route = 0,
    positionIndex = 1,
    rate = 1;
  let holding = false,
    complete = false,
    token = 0;
  const speed = button(bar, "调整步速", () => {
    rate = rate === 1 ? 2 : rate === 2 ? 0.5 : 1;
    speed.textContent = rate + "×";
  });
  speed.textContent = "1×";
  const pause = button(bar, "暂停导览", () => hold(!holding), "pause", "", true);
  button(bar, "结束导览", exit, "close", "", true);
  function hold(status: boolean) {
    if (!trip) return;
    holding = status;
    pause.innerHTML = svg(holding ? "walk" : "pause");
    pause.setAttribute("aria-label", holding ? "继续导览" : "暂停导览");
    if (holding) m.stop();
    redraw();
  }
  function exit() {
    token++;
    trip = undefined;
    bar.hidden = true;
    m.stop();
    redraw();
  }
  async function start(index: number, back = false) {
    const initial = track(files, index, back);
    if (!initial) return;
    route = index;
    rev = back;
    complete = false;
    positionIndex = 1;
    const first = place(initial.ids[0]);
    const run = ++token;
    trip = undefined;
    await arrive(first);
    if (run !== token || near(p, first.door) > 25) return;
    label.removeAttribute("role");
    label.removeAttribute("tabindex");
    label.onclick = null;
    label.onkeydown = null;
    if (first.id === 339 && near(p, first.door) > 0.15) {
      // Portrait framing starts farther back. Walk the extra approach too.
      initial.path.unshift([p.x, p.y]);
      initial.stops = new Map([...initial.stops].map(([i, n]) => [i + 1, n]));
      const extra = new Float64Array(initial.distances.length + 1);
      extra.set(initial.distances, 1);
      extra[0] = extra[1] + near(p, first.door);
      initial.distances = extra;
    }
    trip = initial;
    bar.hidden = false;
    title.textContent = initial.name + (back ? " · 返程" : "");
    pause.hidden = false;
    hold(false);
  }
  async function open() {
    try {
      files ??= await jsonAsset<Waypoints>("walkways.bin");
    } catch {
      toast("未能载入导览");
      return;
    }
    const b = modal("校园导览", "tours");
    el(b, "p", "", "沿实景模型中的道路自动步行，随时可以停下来环顾。手动移动会结束导览。");
    files.journeys.forEach((journey, index) => {
      const trip = track(files, index);
      const row = box(b, "trip");
      const text = box(row, "");
      el(text, "strong", "", journey.name + " · " + Math.round(trip.distances[0]) + " m");
      el(text, "small", "", journey.places.map((i) => place(i).name).join(" → "));
      button(
        row,
        "出发",
        () => {
          close();
          void start(index);
        },
        undefined,
        "primary",
      );
      button(row, "返程", () => {
        close();
        void start(index, true);
      });
    });
  }
  function advance(dt: number) {
    if (!trip || holding || complete) {
      return false;
    }
    const target = trip.path[positionIndex];
    const next = position(target);
    const dx = next.x - p.x,
      dy = next.y - p.y,
      d = Math.hypot(dx, dy);
    const yaw = Math.atan2(dx, dy),
      progress = Math.min(d, 4.2 * rate * dt);
    const turn = wrap(yaw - p.yaw);
    p.yaw = wrap(p.yaw + turn * (1 - Math.exp(-dt * 5)));
    p.pitch += (0.024 - p.pitch) * (1 - Math.exp(-dt * 2));
    if (m.trace(dx, dy, progress, dt) === false) {
      hold(true);
      toast("前方暂不可通行，请稍后继续或手动绕行");
      return false;
    }
    const left = Math.round(trip.distances[positionIndex] + Math.max(0, d - progress));
    if (remaining.textContent !== left + " m") remaining.textContent = left + " m";
    if (d - progress < 0.001) {
      const stop = trip.stops.get(positionIndex);
      if (stop) toast(place(stop).name, 1600);
      positionIndex++;
      if (positionIndex >= trip.path.length) {
        const dest = place(trip.ids.at(-1)!);
        p.yaw = dest.door.yaw;
        p.pitch = dest.door.pitch;
        complete = true;
        holding = true;
        pause.hidden = true;
        m.stop();
        title.textContent = "到达 · " + dest.name;
        remaining.textContent = "原路返回";
        label.setAttribute("role", "button");
        label.tabIndex = 0;
        const go = () => {
          label.removeAttribute("role");
          label.removeAttribute("tabindex");
          label.onclick = null;
          label.onkeydown = null;
          void start(route, !rev);
        };
        label.onclick = go;
        label.onkeydown = (e) => {
          if (e.key === "Enter") go();
        };
        return false;
      }
    }
    return true;
  }
  return {
    open,
    advance,
    exit,
    hold,
    get active() {
      return !!trip;
    },
    get moving() {
      return !!trip && !holding;
    },
    status: () => (trip ? { name: trip.name, holding, complete, rev, positionIndex } : null),
  };
}
