import * as T from "three";
import { airspeed } from "./flight";
import { setupPlay, type Motion } from "./play";
import {
  bearing,
  distance,
  landmarks,
  places,
  nearest,
  spawn,
  type Point,
  type Place,
  type Pose,
} from "./places";
import { add, button, byId as el, closeSheet, icon, modal, openSheet, toast, write } from "./ui";
import { storage, persist } from "./preferences";
import { credits } from "./credits";
import { elevation, loadPaths } from "./elevation";
import {
  Run,
  gates,
  seconds,
  isProgress,
  mergeProgress,
  shuttle,
  type JourneyData,
} from "./journeys";
import { traveler, openingActor } from "./traveler";
import { radar } from "./radar";
import { loadRadar, radarImage } from "./resources";
import type { World, Action } from "./campus";

const key = "progress-v1",
  short = (p: Place) => p.name.split("（")[0];
const controlKey: Record<string, string> = { car: "E", bike: "B", fly: "F", view: "V", light: "T" };
function label(id: string, name: string) {
  const b = el(id);
  write(b.querySelector("span")!, name);
  const title = name + (controlKey[id] ? " " + controlKey[id] : "");
  if (b.getAttribute("aria-label") !== title) b.setAttribute("aria-label", title);
}
export async function prepareGame(action: Action) {
  const opening = await openingActor(action);
  return (world: World) => game(world, opening);
}
function game(world: World, opening: Awaited<ReturnType<typeof openingActor>>) {
  const { model, camera, frames, canvas } = world;
  let active = false,
    ready = false,
    dusk = storage("dusk", false, (v) => typeof v === "boolean");
  let limit = storage<30 | 60>("rate", 30, (v) => v === 30 || v === 60);
  const journal = () =>
    storage<JourneyData>(key, { stamps: [], photos: [], best: null }, isProgress);
  let data = journal();
  let sound: ReturnType<typeof import("./sound").createSound> | undefined,
    ctx: AudioContext | undefined;
  let intent = 0,
    manual = false,
    assist = false,
    progress = 0,
    job = 0,
    clock = 0,
    footfall = 0;
  let parked:
    | { place: Place; path: Point[]; assist: boolean; pose: Pose; target: Point }
    | undefined;
  let guided: Place | undefined,
    goal: Point | undefined,
    path: Point[] = [],
    run: Run | undefined;
  let ride = -1,
    riding = false,
    passenger: Pose | undefined;
  let lastNear = landmarks[0],
    closest = landmarks[0],
    nearDist = Infinity;
  const dot = new T.Vector3(),
    radarDraw = radar();
  const controls = { enabled: false };
  const control = setupPlay(
    model,
    camera,
    controls,
    canvas,
    frames,
    () => {},
    () => world.openMap("sandbox"),
    el("status"),
    {
      frame,
      action,
      aim,
      alert: toast,
      rate: () => limit,
      paused,
      passenger: () => ride >= 0,
    },
  );
  const person = traveler(world, control, opening);
  const body = document.body.dataset;
  const progressText = () => write(el("count"), data.stamps.length + " / " + landmarks.length);
  // Sharing a progress record does not move this player or wake WebGL.
  // Re-read before a write as storage events can arrive after the next input.
  function refreshProgress() {
    data = journal();
    progressText();
  }
  window.addEventListener("storage", (e) => {
    if ((e.key === null || e.key === "nju-suzhou:" + key) && e.storageArea === localStorage)
      refreshProgress();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) refreshProgress();
  });
  function save() {
    data = mergeProgress(journal(), data);
    if (!persist(key, data)) toast("无法写入探索记录，请检查浏览器储存权限");
    progressText();
  }
  function clear() {
    job++;
    path = [];
    goal = undefined;
    guided = undefined;
    run = undefined;
    assist = false;
    ride = -1;
    riding = false;
    clearTimeout(clock);
    el("task").hidden = true;
    el("course").hidden = true;
    el("depart").hidden = el("leave").hidden = true;
    delete body.journey;
  }
  function setTravelText() {
    const p = control.pose();
    label("view", person.view === "third" ? "第一视角" : "第三视角");
    label("car", p.mode === "car" ? "下车" : "跑车");
    label("bike", p.mode === "bike" ? "下车" : "骑行");
    label("fly", p.gliding ? "复飞" : p.mode === "fly" ? "开伞" : "飞行");
    icon(el("fly").querySelector("i")!, p.mode === "fly" && !p.gliding ? "parachute" : "flight");
    label("light", dusk ? "白天" : "傍晚");
    el("light").dataset.time = dusk ? "dusk" : "day";
    icon(el("light").querySelector("i")!, dusk ? "sun" : "moon");
    const flight = p.mode === "fly",
      vehicle = p.mode === "bike" || p.mode === "car";
    el("fly").hidden = ride >= 0;
    el("bike").hidden = el("car").hidden = flight || ride >= 0;
    el("brake").hidden = !vehicle || ride >= 0;
    el("jump").hidden = flight || vehicle;
    el("boostHint").hidden = el("sprint").hidden = p.mode === "car" || !!p.gliding;
    write(el("sprint"), flight ? "加速" : "冲刺");
    el("climb").hidden = el("descend").hidden = !flight || !!p.gliding;
    el("liftHint").hidden = !!p.gliding || ride >= 0;
    el("chuteHint").hidden = !p.gliding;
    write(el("moveHint"), p.gliding ? "调整落点" : flight ? "飞行" : "移动");
    write(el("liftLabel"), flight ? "上升 / Q 下降" : vehicle ? "刹车" : "跳跃");
    el("depart").hidden = ride < 0 || riding || ride >= shuttle.length - 1;
    el("leave").hidden = ride < 0;
    progressText();
  }
  function task(text: string) {
    write(el("task").querySelector("span")!, text);
    el("task").hidden = false;
  }
  function schedule() {
    clearTimeout(clock);
    if (!run?.active) return;
    const left = seconds - run.elapsed(performance.now());
    if (left <= 0) return finish(false);
    task("南门计时　" + (run.index + 1) + " / 3　·　" + Math.ceil(left) + " 秒");
    clock = window.setTimeout(
      schedule,
      Math.min(1000, Math.max(16, (left - Math.ceil(left) + 1) * 1000 + 3)),
    );
  }
  function finish(success: boolean) {
    if (!run) return;
    const elapsed = run.elapsed(performance.now());
    const best = success && (!data.best || elapsed < data.best);
    if (best) {
      data.best = elapsed;
      save();
    }
    clear();
    sound?.bell();
    control.redraw();
    const sheet = openSheet(success ? "抵达西区图书馆" : "时间到");
    add(
      sheet,
      "p",
      success
        ? "用时 " + elapsed.toFixed(2) + " 秒" + (best ? " · 新的个人纪录" : "")
        : "依次穿过南门、仪典草坪和图书馆路标。按 G 跟随方向，按住 Shift 和 W 冲刺。",
    );
    if (data.best) add(sheet, "p", "个人最好 " + data.best.toFixed(2) + " 秒");
    const row = add(sheet, "div", "", "row");
    button(row, "再跑一次", () => world.play("race"), "solid");
    button(row, "继续探索", closeSheet);
  }
  function paused(value: boolean) {
    if (value) {
      if (!frames.visible) pauseAudio();
      run?.pause(performance.now());
      clearTimeout(clock);
    } else if (active && run) {
      run.resume(performance.now());
      schedule();
    }
  }
  function race() {
    clear();
    control.start();
    run = new Run(performance.now());
    body.journey = "race";
    assist = true;
    path = [...gates];
    goal = gates[0];
    schedule();
    control.redraw();
    toast("按住前进穿过 3 个路标 · 沿仪典草坪西侧向北");
  }
  async function guide(place: Place) {
    clear();
    guided = place;
    goal = place.landing ?? place;
    body.journey = "guide";
    task("规划路线 · " + short(place));
    const ticket = ++job,
      origin = { ...control.pose() };
    control.redraw();
    try {
      const [{ plan }, roads] = await Promise.all([import("./directions"), loadPaths()]);
      if (ticket !== job || !active) return;
      const target = place.landing ?? place;
      goal = target;
      const steps = await plan(
        origin,
        target,
        roads,
        control.ground,
        () => active && job === ticket,
      );
      if (ticket !== job || !active) return;
      path = steps;
      task((steps.length ? "步行指引" : "直线方向") + " · " + short(place));
      if (!steps.length) toast("没有找到连续步道，显示直线方向");
      else if (!manual) toast("按 G 或点右下角方向，按住前进跟随路线");
    } catch {
      if (ticket === job) task("直线方向 · " + short(place));
    }
    control.redraw();
  }
  function startShuttle() {
    passenger = { ...control.pose() };
    clear();
    ride = 0;
    control.enter({ ...spawn, mode: "car" });
    body.journey = "shuttle";
    depart();
  }
  function depart() {
    if (ride < 0 || riding || ride >= shuttle.length - 1) return;
    riding = true;
    goal = shuttle[ride + 1];
    path = [goal];
    assist = true;
    task("观光车　下一站 · " + shuttle[ride + 1].name);
    setTravelText();
    control.redraw();
  }
  function leave(returnTo = false) {
    const p = returnTo && passenger ? passenger : { ...control.pose(), mode: "walk" as const };
    clear();
    control.enter(p, true);
  }
  function guidePoint() {
    return path[0] ?? goal;
  }
  function aim(p: Pose, interrupt: boolean) {
    if (ride >= 0) return { target: riding ? goal : undefined, cruise: riding ? 9 : 0 };
    if (interrupt || manual) {
      assist = false;
      manual = false;
    }
    return assist ? { target: guidePoint() } : undefined;
  }
  function onJourney(p: Pose) {
    if (run) {
      const result = run.advance(p, performance.now());
      if (result === "finish" || result === "expired") {
        finish(result === "finish");
        return;
      }
      if (result === "pass") {
        sound?.bell();
        path.shift();
        goal = gates[run.index];
        schedule();
      }
    } else if (ride >= 0) {
      if (riding && goal && distance(p, goal) < 0.85) {
        ride++;
        riding = assist = false;
        goal = undefined;
        path = [];
        sound?.bell();
        task(
          "观光车 · " +
            shuttle[ride].name +
            (ride === shuttle.length - 1 ? " · 终点站" : " · 已到站"),
        );
        setTravelText();
      }
    } else if (guided && goal) {
      while (path.length > 1 && distance(p, path[0]) < (p.mode === "walk" ? 0.46 : 1.25))
        path.shift();
      // The last bend can end on the far side of a planter. When following
      // a walk, stop within one full running stride of the checked viewpoint.
      const radius = assist && p.mode === "walk" && path.length ? 0.7 : 4;
      if (p.mode !== "fly" && distance(p, goal) < radius) {
        if (assist) {
          control.halt();
          if (guided.framing && guided.landing === goal)
            control.face(guided.framing.yaw, guided.framing.pitch);
        }
        toast("抵达 " + short(guided));
        sound?.bell();
        clear();
      }
    }
  }
  const intro = el("intro");
  function hideIntro() {
    if (!intro.hidden) intro.hidden = true;
  }
  const dial = el("instruments"),
    speed = el("speed"),
    state = el("modeName"),
    bar = el("pace"),
    sink = el("sink");
  let lastReading = "";
  function instruments(f: Motion) {
    const mode = f.pose.mode;
    const name = f.glide
      ? "降落伞"
      : f.boosted
        ? "加速"
        : mode === "fly"
          ? "飞行"
          : f.passenger
            ? "观光车"
            : mode === "car"
              ? "跑车"
              : mode === "bike"
                ? "骑行"
                : "步行";
    if (state.textContent !== name || !dial.dataset.state) {
      write(state, name);
      dial.dataset.state = f.glide ? "glide" : f.boosted ? "boost" : mode;
      icon(
        el("travel").querySelector("i")!,
        f.glide
          ? "parachute"
          : f.boosted
            ? "boost"
            : mode === "fly"
              ? "flight"
              : mode === "car"
                ? "car"
                : mode === "bike"
                  ? "bike"
                  : "path",
      );
    }
    // The distance accepted by collision detection is the source of truth.
    // Vertical speed is independent, including while flaring over a landing.
    const kmh = Math.round(Math.abs(f.speed) * 3.6);
    const reading = mode === "car" && f.speed < -0.14 ? "R " + kmh : String(kmh);
    if (lastReading !== name + reading) {
      lastReading = name + reading;
      write(speed, reading);
      const max = f.glide
        ? 10
        : mode === "fly"
          ? airspeed(true)
          : f.passenger
            ? 9
            : mode === "car"
              ? 20
              : mode === "bike"
                ? 14
                : 8;
      bar.style.transform = "scaleX(" + Math.min(1, kmh / Math.round(max * 3.6)) + ")";
    }
    const vertical = f.glide ? -f.glide.sink : f.liftRate;
    const showRate = !!f.glide || !!vertical;
    if (sink.hidden === showRate) sink.hidden = !showRate;
    if (showRate) {
      const label = f.glide?.guiding ? "前往空地" : vertical > 0 ? "上升" : "下降";
      write(sink, label + (vertical > 0 ? " ↑ " : " ↓ ") + Math.abs(vertical).toFixed(1) + " m/s");
    }
  }
  function frame(f: Motion) {
    const p = f.pose;
    const transient = person.update(f);
    instruments(f);
    if (!ready || body.view !== el("view").dataset.current) {
      setTravelText();
      el("view").dataset.current = body.view;
      ready = true;
    }
    const loc = nearest(p, places),
      here = nearest(p, landmarks);
    nearDist = here.dist;
    lastNear = here.place;
    write(el("where"), loc.dist > 150 ? "苏州校区" : short(loc.place));
    if (p.mode !== "fly" && f.grounded && nearDist < 10 && !data.stamps.includes(lastNear.key)) {
      data.stamps.push(lastNear.key);
      save();
      sound?.bell();
      toast("收集印章 · " + short(lastNear) + "　" + data.stamps.length + " / " + landmarks.length);
    }
    if (Math.abs(f.step) > 0) {
      hideIntro();
      footfall += Math.abs(f.step);
      if (footfall > (p.mode === "walk" ? 1.65 : 5)) {
        if (p.mode === "walk" || p.mode === "bike") sound?.step(p.mode === "bike");
        footfall = 0;
      }
    }
    onJourney(p);
    const remaining = landmarks.filter((l) => !data.stamps.includes(l.key));
    closest = remaining.length ? nearest(p, remaining).place : lastNear;
    const point = goal ?? closest.landing!;
    const name = guided
      ? short(guided)
      : run
        ? gates[run.index].name
        : ride >= 0 && riding
          ? shuttle[ride + 1].name
          : short(closest);
    radarDraw(p, path, point, name, assist);
    return transient;
  }
  function afterFrame() {
    // A locked pointer can stop turning without releasing a button.
    if (!frames.moving) control.save();
    const point = guidePoint(),
      marker = el("course");
    if (!point || !active || ride >= 0) {
      if (!marker.hidden) marker.hidden = true;
      return;
    }
    const d = distance(point, control.pose());
    dot
      .set(point.x, elevation(point.x, point.z) + Math.max(2.8, Math.min(14, d * 0.08)), point.z)
      .project(camera);
    const x = ((dot.x + 1) * innerWidth) / 2,
      y = ((1 - dot.y) * innerHeight) / 2;
    const offscreen =
      dot.z > 1 ||
      dot.z < -1 ||
      x < 65 ||
      x > innerWidth - 65 ||
      y < 110 ||
      y > innerHeight - 55 ||
      d < 3;
    if (marker.hidden !== offscreen) marker.hidden = offscreen;
    if (!marker.hidden) {
      marker.style.left = Math.round(x) + "px";
      marker.style.top = Math.round(y) + "px";
      write(
        marker.querySelector("span")!,
        (run ? gates[run.index].name : path.length > 1 ? "转弯" : guided ? short(guided) : "终点") +
          " · " +
          Math.round(d) +
          " m",
      );
    }
  }
  function pauseAudio() {
    if (sound) sound.pause();
    // The opt-in context can start before the optional module arrives.
    else if (ctx) void ctx.suspend().catch(() => {});
  }
  function mute() {
    const old = ctx;
    // Detach synchronously. An earlier close or delayed module must never
    // reset a new context created by a quick second tap.
    ctx = undefined;
    sound?.pause();
    sound = undefined;
    if (old && old.state !== "closed") void old.close().catch(() => {});
    icon(el("sound"), "muted");
    el("sound").setAttribute("aria-pressed", "false");
  }
  async function audio() {
    if (ctx) {
      mute();
      toast("音效已关闭");
      return;
    }
    let current: AudioContext | undefined;
    try {
      current = ctx = new AudioContext();
      const [, { createSound }] = await Promise.all([current.resume(), import("./sound")]);
      if (current !== ctx) return;
      sound = createSound(current);
      if (active && frames.visible) sound.bell();
      else sound.pause();
      icon(el("sound"), "sound");
      el("sound").setAttribute("aria-pressed", "true");
      if (active) toast("音效已开启");
    } catch {
      if (current !== ctx) return;
      mute();
      if (active) toast("浏览器未能开启音效");
    }
  }
  async function photos(gallery: boolean) {
    const ticket = ++intent;
    try {
      const module = await import("./photos");
      if (!active || ticket !== intent || modal()) return;
      if (gallery) {
        module.gallery();
        return;
      }
      world.capture();
      sound?.capture();
      const earned = nearDist < 22;
      if (module.snap(canvas, lastNear, earned) && earned && !data.photos.includes(lastNear.key)) {
        data.photos.push(lastNear.key);
        save();
      }
    } catch {
      toast("照片未保存，请重试");
    }
  }
  function list() {
    const sheet = openSheet("探索南大苏州");
    add(
      sheet,
      "p",
      "探索印章 " + data.stamps.length + " / 20　·　明信片 " + data.photos.length + " / 20",
    );
    const row = add(sheet, "div", "", "row");
    button(row, "南门计时", () => world.play("race"), "solid");
    button(row, "乘观光车", () => world.play("shuttle"));
    button(row, "相册", () => {
      closeSheet();
      void photos(true);
    });
    add(sheet, "p", "在地标旁落地收集印章，按 P 拍摄明信片。选择地点在沙盘查看路线。");
    if (data.best) add(sheet, "p", "中轴最好成绩 " + data.best.toFixed(2) + " 秒");
    const grid = add(sheet, "div", "", "list");
    for (const p of landmarks) {
      const b = button(grid, short(p), () => world.openMap("sandbox", p));
      add(
        b,
        "small",
        (data.stamps.includes(p.key) ? "已集章" : "未到访") +
          (data.photos.includes(p.key) ? " · 有照片" : ""),
      );
    }
  }
  function settings() {
    const sheet = openSheet("操作与设置");
    add(sheet, "h3", "校园漫游");
    credits(sheet);
    let row = add(sheet, "div", "", "row");
    button(row, "继续漫游", closeSheet, "solid");
    button(row, "建筑白模", () => world.openMap("whitebox"));
    button(row, "全景沙盘", () => world.openMap("sandbox"));
    row = add(sheet, "div", "", "row");
    button(row, "探索与计时", list);
    button(row, "从南门出发", () => world.play("start"));
    if (ride >= 0)
      button(row, "乘车前的位置", () => {
        closeSheet();
        leave(true);
      });
    if (guided || run)
      button(row, "结束路线", () => {
        closeSheet();
        clear();
        control.redraw();
      });
    add(sheet, "h3", "人物装束与画面");
    row = add(sheet, "div", "", "row");
    for (const suit of ["egret", "lanyu"] as const)
      button(
        row,
        suit === "egret" ? "白鹭机甲" : "蓝羽机甲",
        () => {
          person.costume(suit);
          settings();
        },
        person.suit === suit ? "solid" : "",
      );
    row = add(sheet, "div", "", "row");
    for (const n of [30, 60] as const)
      button(
        row,
        n === 30 ? "省电 · 30 帧" : "流畅 · 60 帧",
        () => {
          limit = n;
          persist("rate", n);
          settings();
        },
        limit === n ? "solid" : "",
      );
    add(sheet, "h3", "快捷操作");
    add(
      sheet,
      "p",
      "W / S 前后，A / D 转向，Shift 冲刺。拖动环顾，V 切换视角，C 回正。触屏左侧摇杆移动，右侧滑动环顾。",
    );
    add(
      sheet,
      "p",
      "B 骑行，E 驾驶跑车，空格跳跃或刹车。F 起飞，按住 Shift 或触屏「加速」提速。空格上升，Q 下降。右上角显示水平时速。",
    );
    add(
      sheet,
      "p",
      "再按 F 打开降落伞，或按住 Q 降至低空自动开伞。用 WASD 或摇杆调整落点，松手自动着陆。落地前按 F 可复飞。",
    );
    add(
      sheet,
      "p",
      "M 地图，G 跟随方向，再按一次解除。J 探索集章，T 切换时间，P 拍照，H 暂停。相册和进度只存于当前浏览器。",
    );
  }
  function action(code: string) {
    if (!active) return;
    switch (code) {
      case "unfurl":
        person.revealCanopy();
        return;
      case "mode":
        if (control.pose().mode !== "walk") hideIntro();
        if (run && ["fly", "car"].includes(control.pose().mode)) {
          clear();
          toast("本次计时已结束，步行或骑行可参加挑战");
        }
        if (ride >= 0 && control.pose().mode !== "car") clear();
        setTravelText();
        return;
      case "manual":
        if (ride < 0) {
          manual = true;
          assist = false;
        }
        hideIntro();
        return;
      case "view":
        person.toggle();
        setTravelText();
        hideIntro();
        return;
      case "center":
        control.face(guidePoint() ? bearing(control.pose(), guidePoint()!) : control.getHeading());
        return;
      case "light":
        dusk = !dusk;
        world.setTime(dusk);
        persist("dusk", dusk);
        setTravelText();
        return;
      case "sound":
        void audio();
        return;
      case "photo":
        void photos(false);
        return;
      case "pause":
        settings();
        return;
      case "progress":
        list();
        return;
      case "depart":
        depart();
        return;
      case "leave":
        leave();
        return;
      case "cancelTask":
        if (ride >= 0) leave();
        else {
          clear();
          control.redraw();
        }
        return;
      case "jumped":
        sound?.jump();
        return;
      case "bearing": {
        if (ride >= 0) return;
        if (!goal) {
          world.openMap("sandbox", closest);
          return;
        }
        assist = !assist;
        manual = false;
        if (assist) control.face(bearing(control.pose(), guidePoint()!));
        toast(assist ? "已跟随指引，按住前进" : "自由转向");
        control.redraw();
        return;
      }
    }
  }
  return {
    enter(cmd: Action, place?: Place) {
      const previous = parked;
      parked = undefined;
      active = true;
      ready = false;
      manual = false;
      clear();
      person.start();
      world.setTime(dusk);
      if (cmd === "start") control.start();
      else if (cmd === "walk" && place) control.place(place);
      else if (cmd === "fly" && place) control.visit(place.x, place.z);
      else if (cmd === "race") race();
      else if (cmd === "resume" && previous) {
        // Inspecting either overview pauses a walk without discarding the next
        // turn. A pending plan is restarted against the same walkable position.
        control.enter(previous.pose);
        if (previous.path.length) {
          guided = previous.place;
          goal = previous.target;
          path = previous.path;
          assist = previous.assist;
          body.journey = "guide";
          task("步行指引 · " + short(guided));
        } else void guide(previous.place);
      } else {
        control.resume();
        if (cmd === "guide" && place) void guide(place);
        if (cmd === "shuttle") startShuttle();
      }
      control.redraw();
      if (!radarImage())
        requestAnimationFrame(() => {
          if (!active) return;
          void loadRadar(() => active)
            .then(() => {
              if (active) control.redraw();
            })
            .catch(() => {
              if (active) toast("小地图载入失败，可按 M 打开沙盘");
            });
        });
      if (progress++ > 0 || place) hideIntro();
      else window.setTimeout(hideIntro, 5200);
    },
    stop() {
      if (!active) return;
      if (guided && goal)
        parked = { place: guided, path, assist, pose: control.snapshot(), target: goal };
      active = false;
      intent++;
      clear();
      control();
      pauseAudio();
      person.stop();
    },
    route() {
      return parked && { start: parked.pose, via: parked.path };
    },
    resize() {
      // Vehicle and canopy framing depends on the viewport aspect ratio.
      if (active && (control.pose().mode === "car" || control.pose().gliding)) control.redraw();
    },
    afterFrame,
  };
}
