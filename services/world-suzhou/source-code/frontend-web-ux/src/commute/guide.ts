import { clamp, type Point, type Pose } from "../geography";
import { lookup } from "../region/stops";
import { ids, insideOffice, lobby, offices, parking, relative, type Office } from "./offices";
import {
  advice,
  delta,
  itinerary,
  lake,
  locate,
  plan,
  steer,
  type Destination,
  type Path,
} from "./routes";
import { completed } from "./logbook";
import { directions, clearPin, metres, el, type Hooks } from "./directions";
import type { Alternative, Mode, Planner, Transport } from "./alternative";
import type { officeVisit } from "./office-visit";
import type * as T from "three";
import "./trip.css";

const name = (id: Destination) => (id === "yinshanhu" ? "尹山湖" : offices[id].name);
const spot = (id: Destination) => (id === "yinshanhu" ? lake : parking(offices[id]));
const gap = (p: Pose, q: Point) => Math.hypot(p.x - q[0], p.z - q[1]);
const places: Destination[] = ["yinshanhu", ...ids];
const mouth = lookup("dushu-south")!;
const portal: Point = [mouth.x, mouth.z];
const selected = (mode?: string) => mode === "car" || mode === "bike";
type Trip = { path: Path; from: Destination; to: Destination; other?: Alternative };
type Choice = "car" | Mode;
const methodNames = { car: "开车", cycle: "骑单车", metro: "坐地铁" };
const notes = {
  car: "沿导航开车，穿过独墅湖南隧道。到达后下车步行。",
  cycle: "沿地面道路和慢行桥骑行。可手动转向或跟随领骑。",
  metro: "步行进站，乘 2 号线到站后走到楼下。同园区可直接步行。",
};
function context(p: Pose) {
  for (const id of ids) {
    const office = offices[id];
    const [u, v] = relative(p, office);
    if (Math.abs(u) < (v > 0 ? 5.4 : 7.37) && v >= -15.9 && v <= 78.2) return { office, u, v };
  }
}
function makeTrip(to: Destination, from: Destination, planner?: Planner): Trip {
  const other = planner?.(to, from);
  return { from, to, path: other?.path ?? itinerary(plan(to, from)), other };
}
function findRoute(p: Pose, to: Destination, planner?: Planner): Trip | undefined {
  const here = context(p);
  const from = here?.office.id ?? places.find((id) => gap(p, spot(id)) < 6);
  if (from === to) return;
  if (from) return makeTrip(to, from, planner);
  if (planner && p.under && p.z < 6650) return;
  // Rejoin a drive after reload. Match the nearest actual road, never pull
  // across the concrete median or bring a driver through a building.
  let best: Trip | undefined,
    score = 7.2;
  for (const start of places) {
    if (start === to) continue;
    const candidate = makeTrip(to, start, planner);
    const { path, other } = candidate;
    const fix = locate(path, p);
    const offset = other ? other.rejoin(p) : fix.offset;
    if (offset > score || fix.along >= path.total - 1) continue;
    score = offset;
    best = candidate;
  }
  return best;
}

export function commute(h: Hooks) {
  const { canvas, p } = h,
    menu = document.querySelector<HTMLDialogElement>("#trip-menu")!;
  let trip: Trip | undefined;
  let transport: Transport | undefined;
  let method: Choice = "car";
  const modules: Partial<Record<Mode, Planner>> = {};
  let generation = 0;
  let indoors: ReturnType<typeof officeVisit> | undefined;
  let indoorFetch: Promise<typeof officeVisit> | undefined;
  let loadingRoom = false,
    departing = false;
  function interiorModule() {
    indoorFetch ??= import("./office-visit")
      .then((m) => m.officeVisit)
      .catch((error) => {
        indoorFetch = undefined;
        throw error;
      });
    return indoorFetch;
  }
  function room(o: Office, create: typeof officeVisit) {
    indoors?.dispose();
    indoors = create(h, o, menu, show, () => {
      departing = false;
      if (!trip) curb = o;
      change();
    });
    if (departing) indoors.depart();
    change();
    return indoors;
  }
  function welcome(o: Office) {
    if (indoors?.office === o) {
      indoors.prompt();
      return;
    }
    show(
      "lobby",
      o.name,
      loadingRoom ? "正在准备大堂…" : "载入工位与电梯",
      loadingRoom ? "" : "重试",
      () => load(o),
    );
    if (!loadingRoom && canLoad) load(o);
  }
  let canLoad = true;
  function load(o: Office) {
    if (loadingRoom) return;
    loadingRoom = true;
    void interiorModule()
      .then((create) => {
        if (onFoot() && context(p)?.office === o) room(o, create);
      })
      .catch(() => {
        canLoad = false;
        h.notice("楼内导览暂时无法载入，请重试");
      })
      .finally(() => {
        loadingRoom = false;
        change();
      });
  }
  let auto = false,
    assist = true,
    arrived: Destination | undefined;
  let stopped = 0,
    speed = 0,
    heading = 0,
    lastMode = canvas.dataset.travel;
  let facing: Office | undefined, curb: Office | undefined;
  let running: AbortController | undefined;
  let lastUpdate = -Infinity;
  const { strip, show, press, hide } = directions(h);
  const touch = matchMedia("(pointer:coarse)").matches;
  const inCar = () => canvas.dataset.travel === "car";
  const onFoot = () => canvas.dataset.travel === "walk";
  function pause() {
    auto = false;
    facing = undefined;
    indoors?.pause();
    transport?.pause();
    stopped = 0;
    speed = 0;
    lastUpdate = -Infinity;
  }
  function change() {
    lastUpdate = -Infinity;
    h.invalidate();
  }
  function off() {
    pause();
    endTransport();
    indoors?.dispose();
    indoors = undefined;
    departing = false;
    arrived = trip = curb = undefined;
    assist = true;
    delete canvas.dataset.destination;
    delete canvas.dataset.work;
    delete canvas.dataset.stage;
    delete canvas.dataset.distance;
    delete document.documentElement.dataset.desk;
    strip.hidden = true;

    change();
  }
  function resetMotion() {
    pause();
    h.reset();
    change();
  }
  function finishRide() {
    const to = trip!.to;
    endTransport();
    arrived = to;
    trip = undefined;
    delete canvas.dataset.distance;
    delete canvas.dataset.destination;
    if (to !== "yinshanhu") facing = offices[to];
    lastMode = canvas.dataset.travel;
    change();
  }
  function endTransport() {
    transport?.dispose();
    transport = undefined;
    delete document.documentElement.dataset.transport;
  }
  function attach() {
    if (transport || !trip?.other || departing) return;
    h.release();
    lastMode = canvas.dataset.travel;
    transport = trip.other.start(h, show, finishRide);
    document.documentElement.dataset.transport = trip.other.mode;
    change();
  }
  function start(next: Trip) {
    const here = context(p);
    endTransport();
    if (here && onFoot() && here.office.id !== next.to && gap(p, parking(here.office)) > 1.25) {
      pause();
      curb = arrived = undefined;
      departing = true;
      indoors?.depart();
    } else off();
    trip = next;
    assist = true;
    canvas.dataset.destination = next.to;
    clearPin();
    attach();
    change();
  }
  async function choose(to: Destination, current: Trip | undefined, planner?: Planner) {
    if (running) return;
    if (current) {
      start(current);
      menu.close();
      return;
    }
    if (context(p)?.office.id === to) {
      endTransport();
      h.release();
      trip = undefined;
      departing = false;
      curb = undefined;
      indoors?.pause();
      delete canvas.dataset.destination;
      delete canvas.dataset.distance;
      arrived = to;
      menu.close();
      change();
      return;
    }
    if (to === "yinshanhu") return;
    const controller = new AbortController();
    running = controller;
    const text = menu.querySelector("p")!;
    text.textContent = "正在载入尹山湖街景…";
    try {
      await h.travel(lookup("yinshanhu")!, controller.signal);
      if (controller.signal.aborted) return;
      start(makeTrip(to, "yinshanhu", planner));
      menu.close();
    } catch {
      if (!controller.signal.aborted) text.textContent = "暂时无法载入尹山湖，请重试。";
    } finally {
      if (running === controller) running = undefined;
    }
  }
  menu.addEventListener("close", () => {
    if (menu.open) return;
    el("commute").setAttribute("aria-expanded", "false");
    generation++;
    running?.abort();
    running = undefined;
    change();
  });
  function open() {
    if (!h.active() || menu.open) return;
    if (h.aerial()) {
      h.notice("请先回到地面");
      return;
    }
    if (transport?.underground) {
      h.notice("请出站后再切换路线");
      return;
    }
    if (indoors?.locked) {
      h.notice(indoors.seated ? "请先从工位起身" : "请稍候");
      return;
    }
    if (canvas.dataset.travel === "flight") {
      h.notice("请先在路面降落");
      return;
    }
    if (indoors?.upstairs) {
      indoors.open();
      return;
    }
    delete menu.dataset.directory;
    resetMotion();
    menu.innerHTML = `<form method="dialog"><button class="close" aria-label="关闭通勤路线">×</button></form>
   <div class="eyebrow">苏州漫游 · 通勤</div>
   <h2 id="trip-heading">选择目的地</h2>
   <div id="trip-modes" role="group" aria-label="通勤方式"></div>
   <p aria-live="polite"></p>
   <div id="trip-options"></div>
   <small>已在 ${ids.filter(completed).length} / 3 栋楼完成过任务 · 仅本机记录</small>`;
    const text = menu.querySelector("p")!,
      options = el("trip-options");
    async function chooseMethod(next: Choice) {
      if (running) return;
      method = next;
      const ticket = ++generation;
      for (const tab of menu.querySelectorAll<HTMLButtonElement>("[data-method]"))
        tab.setAttribute("aria-pressed", String(tab.dataset.method === next));
      options.replaceChildren();
      text.textContent = "正在准备路线…";
      let planner: Planner | undefined;
      try {
        if (next !== "car")
          planner = modules[next] ??=
            next === "cycle"
              ? (await import("./cycling")).cycling
              : (await import("./metro")).metro;
      } catch {
        if (ticket === generation) text.textContent = "路线暂未载入，请再点一次通勤方式。";
        return;
      }
      if (ticket !== generation || !menu.open) return;
      const here = context(p);
      const nearby = places.some((id) => gap(p, spot(id)) < 6);
      const choices = places
        .map((id) => ({ id, request: findRoute(p, id, planner) }))
        .filter(({ id, request }) => id !== "yinshanhu" || !!request);
      const resume = nearby || !!here || choices.some((row) => row.request);
      el("trip-heading").textContent = resume ? "选择目的地" : "从尹山湖出发";
      text.textContent = notes[next];
      for (const { id, request } of choices) {
        const option = document.createElement("button");
        option.dataset.to = id;
        const office = id !== "yinshanhu" && here?.office.id === id;
        const preview = office ? undefined : (request ?? makeTrip(id, "yinshanhu", planner));
        const label = office
          ? "步行到工位"
          : !request && resume
            ? "从尹山湖出发"
            : (preview!.other?.label ??
              metres(request ? locate(request.path, p).remaining : preview!.path.total));
        const done = id !== "yinshanhu" && completed(id);
        option.innerHTML = `<b>${name(id)}${done ? " ✓" : ""}</b><span>${label}　›</span>`;
        option.onclick = () => void choose(id, request, planner);
        options.append(option);
      }
    }
    for (const key of Object.keys(methodNames) as Choice[]) {
      const tab = document.createElement("button");
      tab.textContent = methodNames[key];
      tab.dataset.method = key;
      tab.onclick = () => void chooseMethod(key);
      el("trip-modes").append(tab);
    }
    if (trip) {
      const stop = document.createElement("button");
      stop.id = "stop-trip";
      stop.textContent = "结束导航";
      stop.onclick = () => {
        off();
        menu.close();
      };
      menu.append(stop);
    }
    menu.showModal();
    void chooseMethod(method);
    el("commute").setAttribute("aria-expanded", "true");
  }
  function cruise() {
    if (!trip || !inCar()) return;
    if (auto) {
      resetMotion();
      return;
    }
    if (locate(trip.path, p).offset > 6.9) {
      h.notice("请先靠近小地图上的导航线");
      return;
    }
    assist = true;
    auto = true;
    stopped = 0;
    change();
  }
  function prompt(now: number) {
    if (h.aerial() || canvas.dataset.travel === "flight") {
      hide();
      return;
    }
    if (now - lastUpdate < 82 && speed > 1 && inCar() && !strip.hidden) return;
    lastUpdate = now;
    const here = context(p);
    if (indoors?.upstairs || indoors?.locked) {
      indoors.prompt();
      return;
    }
    if (indoors && (!onFoot() || here?.office !== indoors.office || !!transport)) {
      indoors.dispose();
      indoors = undefined;
      departing = false;
    }
    if (departing && onFoot() && here) {
      welcome(here.office);
      return;
    }
    if (trip?.other && !departing) {
      attach();
      transport?.prompt();
      if (transport) return;
    }
    if (trip) {
      const { path, to } = trip;
      const fix = locate(path, p),
        a = advice(path, fix, p);
      canvas.dataset.distance = String(Math.round(fix.remaining));
      heading = a.heading;
      const close = a.end < (assist ? 0.52 : 2.15) && fix.remaining < 2.15 && speed < 0.28;
      if (to !== "yinshanhu" && onFoot() && here?.office.id === to) {
        trip = undefined;
        arrived = to;
        delete canvas.dataset.distance;
        delete canvas.dataset.destination;
      } else if (close) {
        if (to === "yinshanhu" && onFoot()) {
          off();
          arrived = to;
        } else {
          show("park", name(to) + "到了", "停车后下车", "下车", () =>
            el(inCar() ? "car" : "bike").click(),
          );
          return;
        }
      } else {
        if (!inCar()) {
          show(
            "board",
            name(to) + " · " + metres(fix.remaining),
            fix.offset > 7 ? "先回到导航线附近" : "沿线行驶 · 随时可手动转向",
            "上车",
            () => el("car").click(),
            heading,
          );
          return;
        }
        const hint =
          fix.offset > 7
            ? "已偏离路线"
            : a.exit < 78
              ? metres(a.exit) + (a.turn > 0 ? " 后右转" : " 后左转")
              : assist
                ? auto
                  ? "巡航中"
                  : touch
                    ? "上推摇杆"
                    : "按 W 前进"
                : "手动驾驶";
        const bearing = a.exit < 50 ? p.yaw + (Math.sign(a.turn) * Math.PI) / 2 : a.heading;
        const label = auto ? "暂停巡航" : assist ? "巡航" : "恢复导航";
        show(
          "drive",
          a.caption.split(" · ")[0] + " · " + metres(fix.remaining),
          hint + "　" + Math.round(speed * 3.6) + " km/h",
          label,
          cruise,
          bearing,
        );
        return;
      }
    }
    if (curb) {
      if (onFoot() && gap(p, parking(curb)) < 1.25) {
        show("back", "回到路边", "选择下一站或自由探索", "通勤路线", open);
        return;
      }
      curb = undefined;
    }
    if (here && onFoot()) {
      welcome(here.office);
      return;
    }
    if (gap(p, lake) < 18 || gap(p, portal) < 12) {
      show(
        "origin",
        arrived === "yinshanhu" ? "已回到尹山湖" : "通勤去上班",
        "选择微软办公楼",
        "选路线",
        open,
      );
      return;
    }
    delete canvas.dataset.stage;
    strip.hidden = true;
  }
  function tick(dt: number, forward: number, side: number, boost: boolean) {
    if (transport) return transport.tick(dt, forward, side, boost);
    if (indoors && onFoot() && indoors.tick(dt, !!forward || !!side)) {
      // A quick floor or desk selection can take over mid-turn at the curb.
      // Do not resume aiming at the street entrance once the lift arrives.
      facing = undefined;
      return true;
    }
    if (lastMode !== canvas.dataset.travel) {
      const parked =
        lastMode === "car" && onFoot() && trip && trip.to !== "yinshanhu"
          ? offices[trip.to]
          : undefined;
      pause();
      lastMode = canvas.dataset.travel;
      if (parked && gap(p, parking(parked)) < 2.5) facing = parked;
      if (!onFoot()) departing = false;
      change();
    }
    // On dismount the car is parallel to the kerb. Pan towards the real
    // entrance without moving the player. Any movement takes over instantly.
    if (facing) {
      if (forward || side || !onFoot()) facing = undefined;
      else {
        const [x, z] = lobby(facing);
        const angle = delta(Math.atan2(x - p.x, p.z - z) - p.yaw);
        const correction = 0.065 - p.pitch;
        h.look(p, clamp(angle, -dt * 3.56, dt * 3.56), clamp(correction, -dt, dt));
        if (Math.abs(angle) < 0.01 && Math.abs(correction) < 0.01) facing = undefined;
        return true;
      }
    }
    const before = [p.x, p.z] as Point;
    if (inCar() && trip) {
      if (Math.abs(side) > (touch ? 0.28 : 0.12) || forward < 0) {
        if (assist || auto) {
          assist = auto = false;
          change();
        }
      } else if (assist) {
        const { fix, a, turn, demand } = steer(trip.path, p, dt, auto ? 1 : forward, boost);
        if (a.end < 0.5 && fix.remaining < 1) {
          resetMotion();
          assist = false;
          return true;
        }
        if (fix.offset > 7) {
          assist = auto = false;
          h.notice("偏离路线，请按小地图回到导航线");
        } else if (auto || forward > 0 || speed > 0.15) {
          h.look(p, turn, clamp(-0.036 - p.pitch, -dt * 0.76, dt * 0.76));
          const localRoad = /创意产业园|中盟西门|园内路|停车/.test(
            trip.path.legs[fix.index]!.label,
          );
          const throttle = localRoad ? Math.min(demand, 10 / (boost ? 38.5 : 22)) : demand;
          const driven = h.drive(dt, throttle, 0, boost);
          speed = dt ? gap(p, before) / dt : 0;
          stopped = demand > 0.1 && speed < 0.08 ? stopped + dt : 0;
          if (stopped > 0.84) {
            resetMotion();
            assist = false;
            h.notice("前方有障碍，请手动绕行");
          }
          return driven;
        }
      }
    }
    const driven = h.drive(dt, forward, side, boost);
    speed = dt ? gap(p, before) / dt : 0;
    return driven;
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (!h.active() || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.code === "KeyT") {
        e.preventDefault();
        press();
      }
      if (indoors?.key(e)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  for (const id of ["car", "bike", "flight", "aerial", "center"]) {
    el(id).addEventListener(
      "click",
      (e) => {
        if (
          transport ||
          indoors?.locked ||
          indoors?.upstairs ||
          ((id === "car" || id === "bike" || id === "flight") && insideOffice(p) && onFoot())
        ) {
          e.preventDefault();
          e.stopImmediatePropagation();
          h.notice(
            transport
              ? "请在通勤中结束导航后切换"
              : indoors?.seated
                ? "请先起身"
                : "请到室外再切换移动方式",
          );
        } else if (id !== "center") pause();
      },
      true,
    );
  }
  canvas.addEventListener("pointerdown", () => {
    facing = undefined;
  });
  window.addEventListener("blur", pause);
  document.addEventListener("visibilitychange", pause);
  window.addEventListener("pagehide", pause);
  return {
    open,
    off,
    pause,
    prompt,
    tick,
    label() {
      if (transport?.station) return { name: transport.station, district: "苏州轨道交通 2 号线" };
      if (indoors?.upstairs) return lookup(indoors.office.id);
      const nearby = context(p);
      if (nearby && nearby.v < 31 && onFoot()) return lookup(nearby.office.id);
    },
    moving: () => !!transport?.moving || auto || !!facing || !!indoors?.moving,
    canSave: () => !transport?.underground && (!indoors?.locked || indoors.seated),
    skipStreets: () => transport?.between,
    hiddenSite: () => (indoors?.upstairs ? indoors.office.id : undefined),
    underground: () => !!transport?.cutaway || (!!indoors && (indoors.basement || indoors.obscure)),
    height: () =>
      transport?.height ?? (indoors?.upstairs || indoors?.locked ? indoors.height : undefined),
    walkable: (x: number, z: number) => indoors?.walkable(x, z),
    async restore() {
      const saved = p.level;
      if (!saved) return false;
      for (const o of Object.values(offices)) {
        const [u, v] = relative(p, o);
        if (Math.abs(u) > 9 || v < -18 || v > 2) continue;
        const visit = room(o, await interiorModule());
        if (await visit.restore(saved)) return true;
        visit.dispose();
        indoors = undefined;
      }
      delete p.level;
      return false;
    },
    indoors: (x: number, z: number) =>
      !!insideOffice({ x, z }) &&
      (selected(canvas.dataset.travel) || canvas.dataset.travel === "cycle"),
    blockView: () =>
      !!transport ||
      !!indoors?.locked ||
      !!indoors?.upstairs ||
      (!!indoors && onFoot() && !!insideOffice(p)) ||
      !!(p.under && p.x > 5700 && p.x < 8470 && p.z > 5900 && p.z < 6620),
    draw(camera: T.PerspectiveCamera) {
      transport?.draw(camera);
      indoors?.draw(camera);
    },
    indoorMap: () => !!indoors?.zoom && !h.aerial(),
    route(ctx: CanvasRenderingContext2D) {
      if (indoors?.zoom && !h.aerial()) {
        indoors.map(ctx);
        return;
      }
      if (!trip) return;
      ctx.save();
      ctx.beginPath();
      const first = trip.path.legs[0]!;
      ctx.moveTo(...first.a);
      for (const leg of trip.path.legs) ctx.lineTo(...leg.b);
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.strokeStyle = "#173f53";
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = "#52eedd";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();
    },
  };
}
