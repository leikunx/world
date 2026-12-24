import * as T from "three";
import {
  type Place,
  type Mode,
  type Saved,
  type Pose,
  SAVE,
  PINS,
  routeUrl,
  params,
  place,
  requested,
  saved,
  read,
  write,
  near,
  clamp,
  closest,
  wrap,
  focus,
} from "./places";
import { canvas, type Display, clockNames } from "./renderer";
import type { landscape } from "./landscape";
import type { Scheduler } from "./schedule";
import {
  ui,
  box,
  button,
  credit,
  el,
  tool,
  toggle,
  toast,
  modal,
  close,
  isDialog,
  describe,
  directory,
  photograph,
  share,
  credits,
  svg,
  distance,
  type Icon,
} from "./ui";
import { motion, safePlace, valid } from "./movement";
import { terrain } from "./terrain";
import { wenjunOccluders } from "./ground.js";
import { controls } from "./controls";
import { prepareSuit, traveler } from "./traveler";
import { riders, finishes, type Rider } from "./wardrobe";
import { atlasMap, radar, type Route } from "./map";

const modeNames: Record<Mode, string> = { walk: "步行", bike: "骑行", car: "驾驶", fly: "飞行" };
const times = "world-sjtu:time:v1";
const defaultFov = 62;
function linkPose() {
  const list = ["x", "y", "yaw", "pitch", "altitude"];
  if (!list.every((k) => params.has(k) && params.get(k) !== "")) return;
  const [x, y, yaw, pitch, altitude] = list.map((k) => Number(params.get(k)));
  const mode = params.get("mode") as Mode;
  if (
    ![x, y, yaw, pitch, altitude].every(Number.isFinite) ||
    !valid(x, y) ||
    !Object.hasOwn(modeNames, mode) ||
    altitude < 0 ||
    altitude > 1850 ||
    Math.abs(pitch) > 1.55
  )
    return;
  return { x, y, yaw: wrap(yaw), pitch, altitude, mode, third: params.get("view") !== "first" };
}
function from(p: Place, third = true): Saved {
  const v = { ...p.door, mode: "walk" as const, third, altitude: 0 };
  if (p.id === 339 && innerWidth < innerHeight) {
    const offset = clamp((0.9 - innerWidth / innerHeight) * 44, 0, 21);
    v.x -= Math.sin(v.yaw) * offset;
    v.y -= Math.cos(v.yaw) * offset;
    v.pitch *= 22 / (22 + offset);
  }
  return v;
}
function choosePose(): Saved {
  const direct = requested(),
    memo = saved();
  const p = linkPose() ?? (direct ? from(direct, memo?.third) : (memo ?? from(place(339))));
  if (params.get("view") === "first" || params.get("pov") === "first") p.third = false;
  if (params.get("view") === "third" || params.get("pov") === "third") p.third = true;
  if (params.get("mode") === "fly" && !linkPose()) {
    p.mode = "fly";
    p.altitude = 85;
    p.pitch = -0.58;
  } else if (params.get("mode") === "bike" || params.get("mode") === "car") {
    p.mode = params.get("mode") as Mode;
    p.pitch = 0.015;
  }
  return p;
}
const water = (p: Pose) =>
  [369, 372, 347, 376].some((id) => near(place(id), p) < (id === 372 ? 108 : 174));

export async function start(view: Display, data: ReturnType<typeof landscape>, loop: Scheduler) {
  const camera = new T.PerspectiveCamera(defaultFov, innerWidth / innerHeight, 0.1, 6200);
  const p = choosePose();
  const ground = terrain(loop.wake, toast);
  data.setOccluders(wenjunOccluders);
  let active = false,
    pending = false,
    paused = false,
    clean = false;
  let fov = defaultFov,
    slot = read<number>(times, 0);
  if (!Number.isInteger(slot) || !clockNames[slot]) slot = 0;
  view.time(slot);
  const frameParam = params.get("camera");
  const firstShot = frameParam && /^\d+$/.test(frameParam) ? Number(frameParam) : -1;
  let deferLanding = firstShot >= 0 && firstShot < 352;
  const action = deferLanding ? undefined : motionReady(p);
  const initialSuit = prepareSuit(p, deferLanding);
  async function motionReady(start: Saved) {
    await Promise.all([data.first(start, start.altitude), ground.at(start.x, start.y)]);
    if (start.mode === "fly") return;
    const landing = safePlace(ground.sample, start, start.mode === "car");
    if (landing) Object.assign(start, landing);
    else {
      Object.assign(start, from(place(339), start.third));
      await Promise.all([data.first(start), ground.at(start.x, start.y)]);
    }
  }
  await action;
  const m = motion(p, ground.sample, deferLanding);
  const player = traveler(view, camera, p, m, ground.sample, loop.wake, initialSuit);
  const record = read<number[]>(PINS, []);
  const visited = new Set(Array.isArray(record) ? record.filter((i) => focus.includes(i)) : []);
  let route: Route | undefined,
    navigation: typeof import("./directions") | undefined,
    req = 0;
  let audio: ReturnType<typeof import("./sound").sound> | undefined;
  let soundWanted = false,
    soundRev = 0;
  let dirty = false,
    remember = 0,
    lastSaved = "",
    lastId = 0,
    nearby = requested() ?? place(339);
  let firstLoad = true,
    interval = 0;
  let shot = -1,
    beforeCamera: Saved | undefined,
    shotCount = 0;

  const elMode = new Map<Mode, HTMLButtonElement>();
  document.body.classList.add("walking");
  document.title = "上海交通大学 · 闵行校区漫游";
  const corner = box(ui, "corner top left location");
  const row = box(corner, "loc-row");
  const radarButton = button(row, "打开地图", map, undefined, "radar");
  radarButton.querySelector("span")!.remove();
  const smallMap = el(radarButton, "canvas");
  const mini = radar(smallMap, p, loop.wake);
  el(radarButton, "i", "", "N");
  const locationPanel = button(row, "选择地点", search, undefined, "location-panel glass");
  locationPanel.replaceChildren();
  el(locationPanel, "small", "campus-name", "上海交通大学 · 闵行");
  const heading = box(locationPanel, "street");
  const title = el(heading, "strong");
  heading.insertAdjacentHTML("beforeend", svg("right"));
  const stats = box(locationPanel, "stats");
  // The compact directory button has its own action name. Announce changes
  // separately so screen readers can still identify the current landmark.
  const announcement = el(corner, "span", "sr-place");
  announcement.setAttribute("role", "status");
  const actorInfo = el(ui, "span", "sr-place");
  actorInfo.setAttribute("role", "status");
  const pendingSuit = el(ui, "div", "actor-load glass");
  pendingSuit.hidden = true;
  const modelName = el(pendingSuit, "span");
  const retrySuit = button(pendingSuit, "重新载入角色", player.retrySuit, undefined, "primary");
  let lastActor = "",
    suitTimer = 0;
  // Announce the character actually rendered, separately from the stored
  // selection. Never tell the player a suit is visible while still loading.
  function reportActor() {
    const body = document.body.dataset;
    const requested = shot < 0 && p.mode !== "car" && body.camera === "third";
    const shown = requested && body.actor === player.suit;
    const name = riders[player.suit];
    const label = !requested
      ? ""
      : shown
        ? "当前角色 · " + name + (player.suit === "changfeng" ? " · " + body.skin : "")
        : player.suitFailed
          ? name + "载入失败"
          : "正在载入" + name + "…";
    if (lastActor === label) return;
    lastActor = label;
    actorInfo.textContent = label;
    clearTimeout(suitTimer);
    pendingSuit.hidden = true;
    if (!requested || shown) return;
    modelName.textContent = label;
    retrySuit.hidden = !player.suitFailed;
    if (player.suitFailed) pendingSuit.hidden = false;
    else
      suitTimer = window.setTimeout(() => {
        pendingSuit.hidden = false;
      }, 450);
  }
  credit(corner);
  const guideBox = box(corner, "route glass");
  const arrow = button(guideBox, "调整至导航方向", faceDirection, "arrow", "primary", true);
  const destLabel = button(guideBox, "查看路线", map);
  button(guideBox, "取消导航", cancel, "close", "subtle", true);
  guideBox.hidden = true;
  const tools = box(ui, "corner top right tools walk-tools");
  tool(tools, "校园总览", "layers", () => location.assign(routeUrl("/sky-view")));
  tool(tools, "拍照与原作机位 P", "camera", photos);
  const soundBtn = tool(tools, "环境音效", "silent", sounds);
  tool(tools, "切换时段 N", "sun", time);
  tool(tools, "漫游帮助", "question", help);
  tool(tools, "暂停与设置", "pause", menu);
  let tour: ReturnType<typeof import("./tour").tours> | undefined;
  async function tours() {
    try {
      tour ??= (await import("./tour")).tours(p, m, arrive, loop.wake);
      if (tour.moving) tour.hold(true);
      await tour.open();
    } catch {
      toast("导览暂时无法打开");
    }
  }
  const tourButton = button(corner, "校园导览", () => void tours(), "flag", "glass tour-start");
  const lower = box(ui, "corner bottom left walk-lower");
  const hints = box(lower, "hint glass inputs");
  const stick = box(lower, "stick");
  stick.setAttribute("role", "group");
  stick.setAttribute("aria-label", "移动摇杆");
  box(stick, "thumb");
  const bottom = box(ui, "corner bottom right walk-actions");
  const vertical = box(bottom, "vertical");
  const up = tool(vertical, "上升", "arrow", () => {});
  const down = tool(vertical, "下降", "down", () => {});
  const fast = button(vertical, "加速", () => {}, undefined, "glass fast");
  const brake = button(vertical, "刹车", () => {}, undefined, "glass stop");
  const jump = button(vertical, "跳跃", () => m.hop(), "arrow", "glass jump");
  const hud = box(bottom, "hud");
  const speed = box(hud, "speed");
  const pov = tool(hud, "切换视角 V", "eye", perspective);
  const recenter = tool(hud, "回正视角 C", "center", reset);
  const modes = box(bottom, "modes glass");
  const keys: Record<Mode, string> = { walk: "1", bike: "B", car: "E", fly: "F" };
  for (const [mode, label] of Object.entries(modeNames)) {
    const name = mode as Mode;
    const btn = button(modes, label, () => travel(name), name);
    btn.dataset.mode = name;
    el(btn, "kbd", "", keys[name]);
    elMode.set(name, btn);
  }
  const photoBar = box(ui, "photo-bar glass");
  photoBar.hidden = true;
  button(
    photoBar,
    "上一个机位",
    () => showShot((shot + shotCount - 1) % shotCount),
    "back",
    "",
    true,
  );
  const shotPicker = button(photoBar, "选择机位", openAlbum);
  // Keep the truncating span so long names cannot overlap either arrow.
  const shotTitle = shotPicker.querySelector("span")!;
  shotTitle.id = "active-camera";
  shotPicker.setAttribute("aria-describedby", shotTitle.id);
  button(photoBar, "下一个机位", () => showShot((shot + 1) % shotCount), "right", "", true);
  button(photoBar, "保存照片", take, "camera", "", true);
  button(photoBar, "退出取景", leaveShot, "close", "", true);
  const restore = button(ui, "显示界面", () => minimal(false), "more", "glass unhide", true);
  restore.hidden = true;
  function minimal(v: boolean) {
    clean = v;
    ui.classList.toggle("clear", v);
    restore.hidden = !v;
  }
  function mark() {
    if (!active || shot >= 0 || pending) return;
    dirty = true;
    if (!remember) remember = window.setTimeout(save, 650);
  }
  function save() {
    clearTimeout(remember);
    remember = 0;
    if (!dirty || pending || shot >= 0) return;
    const value = { ...p, yaw: wrap(p.yaw) };
    const next = JSON.stringify(value);
    if (next !== lastSaved) {
      if (!write(SAVE, value)) toast("当前浏览器无法保存进度");
      lastSaved = next;
    }
    dirty = false;
  }
  function loc() {
    const gatePose = from(place(339));
    const { loc, d } =
      near(gatePose, p) < 5.5 ? { loc: place(339), d: near(gatePose, p) } : closest(p.x, p.y);
    nearby = loc;
    if (lastId !== loc.id) {
      lastId = loc.id;
      title.textContent = loc.name;
      announcement.textContent = "当前位置 · " + loc.name;
      document.body.dataset.place = loc.key;
    }
    if (shot < 0 && p.mode !== "fly" && d < 27 && focus.includes(loc.id) && !visited.has(loc.id)) {
      visited.add(loc.id);
      write(PINS, [...visited]);
    }
    const value =
      "探索 " +
      visited.size +
      " / " +
      focus.length +
      "   ·   " +
      (p.mode === "fly" ? "高度 " + Math.round(p.altitude) + " m" : distance(d));
    if (stats.textContent !== value) stats.textContent = value;
  }
  let navYaw = 0;
  function faceDirection() {
    p.yaw = navYaw;
    p.pitch = 0.015;
    player.reset();
    mark();
    loop.wake();
  }
  function updateGuide() {
    guideBox.hidden = !route;
    if (!route || !navigation) return;
    if (near(p, route.target.door) < 6) {
      toast("已到达" + route.target.name);
      cancel();
      audio?.bell();
      return;
    }
    const value = navigation.remaining(p, route);
    navYaw = value.yaw;
    const onFoot =
      route.approach && route.points.length === 2 && (p.mode === "car" || p.mode === "bike");
    const msg = onFoot
      ? "建议步行 · 约 " + distance(value.sum)
      : route.target.name + " · " + distance(value.sum);
    if (destLabel.textContent !== msg) destLabel.textContent = msg;
    arrow.style.transform = "rotate(" + (navYaw - p.yaw) + "rad)";
  }
  function cancel() {
    route = undefined;
    req++;
    guideBox.hidden = true;
    loop.wake();
  }
  async function navigate(site: Place) {
    const token = ++req;
    try {
      navigation ??= await import("./directions");
      const next = await navigation.guideTo(p, site);
      if (token !== req) return;
      route = next;
      updateGuide();
      if (route) toast("跟随箭头前进，点地图查看完整路线");
    } catch {
      toast("未能规划路线，可换一种出行方式");
    }
    loop.wake();
  }
  function map() {
    atlasMap(p, route, details, cancel);
  }
  function search() {
    directory(details, p);
  }
  function details(site: Place) {
    const body = modal(site.name, "site");
    void describe(body, site);
    const actions = box(body, "actions");
    button(
      actions,
      "导航",
      () => {
        close();
        void navigate(site);
      },
      "guide",
    );
    button(
      actions,
      "传送至门口",
      () => {
        close();
        void arrive(site);
      },
      "pin",
      "primary",
    );
    const bottom = box(body, "actions");
    button(
      bottom,
      "沙盘定位",
      () =>
        location.assign(routeUrl("/sky-view?mode=sandbox&place=" + encodeURIComponent(site.key))),
      "layers",
    );
    button(bottom, "查找其他地点", search, "search");
  }
  async function arrive(site: Place) {
    if (tour?.active) tour.exit();
    if (pending) return;
    if (shot >= 0 && !(await leaveShot())) return;
    cancel();
    pending = true;
    input.clear();
    const next = from(site, p.third);
    try {
      await Promise.all([data.first(next), ground.at(next.x, next.y)]);
      if (ground.sample(next.x, next.y) < 0) throw Error("Landing unavailable");
      Object.assign(p, next);
      m.reset();
      player.reset();
      fov = defaultFov;
      history.replaceState(null, "", routeUrl("/"));
      pending = false;
      mark();
      save();
      refine();
      toast(site.name);
    } catch {
      toast("未能到达，请检查网络后重试");
    } finally {
      pending = false;
      loop.wake();
    }
  }
  async function travel(mode: Mode) {
    tour?.exit();
    if (pending || m.busy) return;
    if (shot >= 0 && !(await leaveShot())) return;
    if (mode === p.mode && mode !== "walk") mode = "walk";
    if (p.mode === "fly" && mode !== "fly") {
      ground
        .at(p.x, p.y)
        .then(() => {
          if (p.mode !== "fly") return;
          if (!m.land()) toast("附近没有可站立的路面，请飞到岸边");
          else {
            if (mode !== "walk") afterLanding = mode;
            loop.wake();
          }
        })
        .catch(() => toast("未能加载地面，请稍后重试"));
      return;
    }
    if (mode === "fly") m.takeoff();
    else {
      if (mode === "car") {
        const location = safePlace(ground.sample, p, true, 16);
        if (!location) {
          toast("这里没有足够的车位，请前往开阔路面");
          return;
        }
        Object.assign(p, location);
        p.third = true;
      }
      p.mode = mode;
      p.altitude = 0;
      p.pitch = mode === "walk" ? 0.02 : 0;
      m.reset();
    }
    player.reset();
    fov = defaultFov;
    mark();
    loop.wake();
    if (route) void navigate(route.target);
  }
  let afterLanding: Mode | undefined;
  function perspective() {
    if (shot >= 0) return;
    player.toggle();
    mark();
  }
  function time() {
    slot = (slot + 1) % clockNames.length;
    view.time(slot);
    write(times, slot);
    toast(clockNames[slot]);
    loop.wake();
  }
  function reset() {
    p.pitch = p.mode === "fly" ? -0.42 : 0.025;
    fov = defaultFov;
    player.reset();
    mark();
    loop.wake();
  }
  function shareView() {
    const url = new URL("/", location.href);
    if (shot >= 0) url.searchParams.set("camera", String(shot));
    else {
      for (const k of ["x", "y", "yaw", "pitch", "altitude"] as const)
        url.searchParams.set(k, String(+p[k].toFixed(5)));
      url.searchParams.set("mode", p.mode);
      url.searchParams.set("view", p.third ? "third" : "first");
    }
    close();
    void share(url.href);
  }
  function help() {
    const b = modal("漫游帮助", "about");
    for (const [t, d] of [
      [
        "步行与观察",
        "WASD 移动，Shift 加速，空格跳跃。拖动画面转向，单击锁定鼠标，Esc 退出锁定。滚轮或双指调整视野。",
      ],
      [
        "出行方式",
        "B 骑行，E 驾驶，F 飞行，再按一次返回步行。也可用数字 1、2、3、4 分别步行、骑车、飞行、驾驶。驾车时 A、D 转向，S 倒车，空格刹车。飞行用空格上升、Q 下降。",
      ],
      [
        "触屏",
        "左侧摇杆移动，右侧拖动环顾。摇杆推到边缘可加速。飞行时按住上升或下降，点步行自动落地。",
      ],
      [
        "地点与取景",
        "M 地图，G 搜索地点，V 切换视角，C 回正，N 切换时段，P 查看 352 个原作机位，K 拍照。H 选择角色，T 切换机甲涂装或换装，X 换车色。",
      ],
      [
        "进度",
        "漫游位置和探索记录保存在当前浏览器。白模、沙盘和取景不会改变进度。地图路线仅用于游戏，路网终点可能离门口还有一小段路。",
      ],
    ]) {
      el(b, "strong", "", t);
      el(b, "p", "", d);
    }
    button(b, "关于数字交大与许可", credits, "cube");
  }
  function menu() {
    paused = true;
    const b = modal("漫游已暂停", "pause-menu");
    const actions = box(b, "menu-grid");
    const add = (name: string, icon: Icon, fn: () => void) => button(actions, name, fn, icon);
    add("继续漫游", "walk", close).classList.add("primary");
    add("查找地点", "search", search);
    add("校园导览", "flag", () => void tours());
    add("环境音效", "sound", () => {
      close();
      void sounds();
    });
    add("原作机位", "camera", openAlbum);
    add("分享视角", "share", shareView);
    add("角色与载具", "person", characters);
    add("切换时段", "sun", () => {
      close();
      time();
    });
    add("隐藏界面", "eye", () => {
      close();
      minimal(true);
    });
    add("返回思源门", "pin", () => {
      close();
      void arrive(place(339));
    });
    add("漫游帮助", "question", help);
    add("模型与许可", "cube", credits);
    b.parentElement!.addEventListener("close", () => {
      paused = false;
      loop.wake();
    });
  }
  function characters() {
    const b = modal("角色与载具", "wardrobe");
    const select = (id: Rider, skin?: number) => {
      close();
      if (p.mode === "car") travel("walk");
      player.choose(id, skin);
      mark();
    };
    el(b, "strong", "", riders.changfeng + " · 涂装");
    const row = box(b, "actions finishes");
    finishes.forEach(({ name, colors }, i) => {
      const btn = button(row, name, () => select("changfeng", i));
      const chip = el(btn, "i");
      chip.style.background = "linear-gradient(115deg," + colors + ")";
      toggle(btn, player.suit === "changfeng" && player.skin === i);
    });
    const others = box(b, "actions");
    for (const id of ["egret", "lanyu"] as const) {
      toggle(
        button(others, riders[id], () => select(id), "person"),
        player.suit === id,
      );
    }
    button(
      b,
      "切换视角",
      () => {
        close();
        perspective();
      },
      "eye",
      "switch",
    );
    button(
      b,
      "更换车身颜色",
      () => {
        close();
        if (p.mode !== "car") travel("car");
        player.changePaint();
        mark();
      },
      "car",
      "switch",
    );
  }
  async function sounds() {
    soundWanted = !soundWanted;
    const n = ++soundRev;
    if (!soundWanted) {
      void audio?.dispose();
      audio = undefined;
    } else
      try {
        const mod = await import("./sound");
        if (n !== soundRev) return;
        audio = mod.sound();
        audio.bell();
      } catch {
        soundWanted = false;
        toast("浏览器未开启音频");
      }
    soundBtn.innerHTML = svg(soundWanted ? "sound" : "silent");
    toggle(soundBtn, soundWanted);
  }
  function photos() {
    const b = modal("校园取景");
    button(
      b,
      "保存当前画面",
      () => {
        close();
        take();
      },
      "camera",
      "switch",
    );
    button(b, "查看 352 个原作机位", openAlbum, "eye", "switch");
    button(b, "分享这个视角", shareView, "share", "switch");
  }
  function take() {
    photograph(() => draw(0, false), canvas, "闵行 · " + nearby.name);
  }
  async function openAlbum() {
    try {
      const lib = await import("./cameras");
      const frames = await lib.gallery();
      lib.album(frames, (n) => showShot(n));
    } catch {
      toast("未能打开原作机位");
    }
  }
  async function showShot(n: number) {
    if (pending) return;
    save();
    pending = true;
    try {
      const lib = await import("./cameras");
      const frames = await lib.gallery();
      shotCount = frames.length;
      if (!frames[n]) return;
      const { name, x, y, altitude, yaw, pitch, fov: scale } = lib.poseOf(frames[n]);
      if (tour?.active) tour.hold(true);
      if (shot < 0) beforeCamera = { ...p };
      await data.first({ x, y }, altitude);
      shot = n;
      Object.assign(p, { x, y, altitude, yaw, pitch, mode: "fly", third: false });
      fov = scale;
      player.reset();
      shotPicker.title = name;
      shotTitle.textContent = name;
      photoBar.hidden = false;
      ui.classList.add("framing");
      if (deferLanding && active) history.replaceState(null, "", routeUrl("/?camera=" + n));
      if (active) refine();
    } catch {
      toast("未能载入此机位");
    } finally {
      pending = false;
      loop.wake();
    }
  }
  async function leaveShot() {
    if (shot < 0 || pending || !beforeCamera) return false;
    if (deferLanding) {
      // Keep the photo visible while the destination loads. A failed floor
      // request must leave both the link and the saved tour available.
      const title = shotTitle.textContent;
      pending = true;
      shotTitle.textContent = "正在返回漫游…";
      try {
        await motionReady(beforeCamera);
        history.replaceState(null, "", routeUrl("/"));
        deferLanding = false;
      } catch {
        toast("无法返回漫游，请检查网络后重试");
        return false;
      } finally {
        pending = false;
        shotTitle.textContent = title;
      }
    }
    Object.assign(p, beforeCamera);
    shot = -1;
    beforeCamera = undefined;
    player.reset();
    m.reset();
    photoBar.hidden = true;
    ui.classList.remove("framing");
    fov = defaultFov;
    refine();
    loop.wake();
    return true;
  }
  function key(k: string) {
    if (pending) return;
    if (shot >= 0) {
      if (k === "ArrowRight") void showShot((shot + 1) % shotCount);
      if (k === "ArrowLeft") void showShot((shot + shotCount - 1) % shotCount);
      if (k === "KeyK") take();
      if (k === "Escape") leaveShot();
      return;
    }
    switch (k) {
      case "Digit1":
        return travel("walk");
      case "Digit2":
      case "KeyB":
        return travel("bike");
      case "Digit3":
      case "KeyF":
        return travel("fly");
      case "Digit4":
      case "KeyE":
        return travel("car");
      case "KeyV":
        return perspective();
      case "KeyC":
        return reset();
      case "KeyT":
        if (p.mode === "car") return;
        player.changeSuit();
        mark();
        return;
      case "KeyH":
        return characters();
      case "KeyX":
        if (p.mode === "car") {
          player.changePaint();
          mark();
        } else travel("car");
        return;
      case "Space":
        return m.hop();
      case "KeyM":
        return map();
      case "KeyG":
        return search();
      case "KeyN":
        return time();
      case "KeyP":
        return void openAlbum();
      case "KeyK":
        return take();
      case "KeyR":
        return details(nearby);
      case "Escape":
        return clean ? minimal(false) : menu();
    }
  }
  const input = controls(
    stick,
    loop.wake,
    (dx, dy) => {
      if (pending) return;
      if (shot >= 0) p.yaw += dx;
      else player.look(dx);
      p.yaw = wrap(p.yaw);
      p.pitch = clamp(p.pitch + dy, -1.48, 1.45);
      mark();
      loop.moving();
    },
    key,
    () => {
      if (tour?.moving) tour.hold(true);
      m.stop();
      audio?.stop();
      save();
      loop.wake();
    },
    (by) => {
      fov = clamp(fov * by, 26, 91);
      loop.moving();
    },
    (x, y) => {
      if (clean) {
        minimal(false);
        return;
      }
      if (shot >= 0) return;
      const ray = new T.Raycaster();
      ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
      const hit = data.pick(ray);
      if (hit) details(hit);
    },
  );
  input.hold(up, "rise");
  input.hold(down, "sink");
  input.hold(fast, "fast");
  input.hold(brake, "brake");
  input.hold(jump, "Space");
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) save();
  });
  window.addEventListener("sjtu:resume", () => loop.wake());
  function hudMode() {
    for (const [key, btn] of elMode) toggle(btn, p.mode === key);
    up.hidden = down.hidden = p.mode !== "fly";
    brake.hidden = p.mode !== "car";
    jump.hidden = p.mode !== "walk";
    hints.textContent =
      p.mode === "car"
        ? "W S 油门 / 倒车　 A D 转向　 空格 刹车"
        : p.mode === "fly"
          ? "WASD 飞行　 空格 / Q 升降　 Shift 加速"
          : "WASD 移动　 Shift 加速　 V 视角　 M 地图";
    speed.hidden = p.mode === "walk";
  }
  function refine() {
    active = true;
    data.refine(p, p.mode === "fly" ? p.altitude : 0, p.yaw, false, true, true);
    if (shot < 0) void mini.image();
  }
  let prevMode: Mode | undefined,
    warnedBehind = false;
  function draw(dt: number, moving: boolean) {
    const inputValues = input.sample();
    const manual = !!(
      inputValues.forward ||
      inputValues.right ||
      inputValues.turn ||
      inputValues.rise
    );
    const old = p.mode;
    const backing = inputValues.forward < 0 && (old !== "car" || m.speed <= 0);
    const enabled = !pending && !paused && !isDialog() && shot < 0;
    if (tour?.active && manual) tour.exit();
    const following = tour?.moving;
    const again = enabled && (following ? tour!.advance(dt) : m.advance(dt, inputValues));
    // The follow camera may hide a tree or parked car directly behind the
    // player. Explain a blocked reverse once, including for touch controls.
    if (!enabled || !backing || following) warnedBehind = false;
    else if (m.blocked && !warnedBehind) {
      toast("后方有障碍，请换个方向");
      warnedBehind = true;
    }
    const hide = !!tour?.active || !!route;
    if (tourButton.hidden !== hide) tourButton.hidden = hide;
    if (old === "fly" && p.mode === "walk") {
      if (afterLanding) {
        const target = afterLanding;
        afterLanding = undefined;
        travel(target);
      }
      if (route) void navigate(route.target);
    }
    if (enabled && (following || manual || again || m.step || p.mode !== old)) mark();
    const change = p.mode !== prevMode;
    if (change) {
      hudMode();
      prevMode = p.mode;
    }
    if (shot >= 0) {
      camera.aspect = view.size(moving);
      camera.position.set(p.x, p.altitude, -p.y);
      camera.rotation.set(p.pitch, -p.yaw, 0, "YXZ");
      camera.fov = fov;
      camera.near = 0.085;
      camera.updateProjectionMatrix();
      document.body.dataset.mode = "photo";
    } else {
      if (again && dt) view.pace(dt);
      camera.aspect = view.size(moving);
    }
    if (shot >= 0) player.hide();
    const easing = shot < 0 && player.update(dt, inputValues.fast, fov);
    if (shot < 0 && p.mode !== "fly" && (manual || following))
      ground.ahead(p, Math.max(29, m.speed * 3));
    if (active) data.refine(p, p.mode === "fly" ? p.altitude : 0, p.yaw, false, true);
    if (shot < 0) {
      if (interval <= 0 || !again || change) {
        loc();
        updateGuide();
        interval = 0.14;
      } else interval -= dt;
      mini.render(route);
      if (!speed.hidden) {
        const text =
          p.mode === "fly"
            ? Math.round(p.altitude) + " m"
            : Math.round(Math.abs(m.speed) * 3.6) + " km/h";
        if (text !== speed.textContent) speed.textContent = text;
      }
      audio?.step(p.mode, m.step, m.speed);
    }
    view.u.hazeRate.value = 0.0011 / (1 + Math.max(0, p.altitude - 12) * 0.012);
    view.u.tick.value += dt;
    const position = [p.x, p.y, m.feet, p.yaw, p.pitch, p.altitude]
      .map((n) => +n.toFixed(5))
      .join(",");
    if (canvas.dataset.view !== position) canvas.dataset.view = position;
    view.draw(camera, p.x, p.y, Math.max(80, p.altitude * 1.35), water(p));
    reportActor();
    if (firstLoad) {
      firstLoad = false;
      if (shot < 0 && (requested() || linkPose() || params.has("mode"))) {
        dirty = true;
        save();
      }
    }
    return enabled && (manual || again || easing);
  }
  // Select the requested Blender camera before marking the first frame ready.
  // No walking scene, model or visit should be created just to open a picture.
  if (deferLanding) {
    await showShot(firstShot);
    if (shot < 0) throw Error("未能打开机位");
  }
  return {
    draw,
    refine,
    status: () => ({
      ...p,
      feet: m.feet,
      pace: m.pace,
      speed: m.speed,
      shot,
      fov,
      blocked: m.blocked,
      matrix: camera.matrixWorld.toArray(),
      projection: camera.projectionMatrix.toArray(),
      tour: tour?.status(),
      route: route?.target.key,
    }),
  };
}
