import "./sky.css";
import { boundary, survey, theta, type Footprint } from "../site";
import type { StreetMap } from "../district/extent";
import type { Lens } from "./camera";
import { el, icon } from "./shell";

type Motion = {
  redraw: () => void;
  change: () => void;
  commit: () => void;
  reset: () => void;
  relief: () => void;
};

// Reuse the real controls and listeners so that every pointer action,
// keyboard shortcut and shared link drives a single camera state.
export function skyControls(lens: Lens, motion: Motion) {
  const mount = el("atlas");
  mount.classList.add("sky");
  const stage = el("stage");
  const header = mount.querySelector("header")!;
  const cluster = (id: string, label: string) => {
    const box = document.createElement("div");
    box.id = id;
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", label);
    stage.append(box);
    return box;
  };
  const make = (id: string, title: string, svg: string) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = id;
    btn.title = title;
    btn.setAttribute("aria-label", title);
    btn.innerHTML = svg;
    return btn;
  };
  const here = cluster("sky-location", "方位与地点");
  const north = el("north");
  const text = document.createElement("div");
  text.className = "sky-title";
  text.innerHTML = "<h1>长沙市明德中学</h1>";
  text.append(el("summary"));
  const find = document.createElement("div");
  find.className = "sky-search";
  find.append(el("browse"), el("gateBrowse"));
  text.append(find);
  here.append(north, text);
  const updateMap = compass(north, motion.redraw);
  north.setAttribute("title", "小地图 · 点按朝北");
  const nav = header.querySelector("nav")!;
  nav.id = "sky-modes";
  stage.append(nav);
  const tools = cluster("sky-tools", "视角工具");
  const reset = make("sky-reset", "视角回正", icon("focus"));
  reset.onclick = motion.reset;
  tools.append(el("share"), el("capture"), reset, el("help"));
  const rail = el("rail");
  const elevation = make(
    "levels",
    "地形与楼高",
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 19 7-13 4 7 3-5 6 11H2Zm4-7 3 1 2-2"/></svg><span>高程</span>',
  );
  elevation.onclick = motion.relief;
  rail.append(elevation);

  const views = cluster("sky-views", "常用视角与漫游");
  const row = document.createElement("div");
  row.className = "sky-links";
  row.append(el("return"));
  const more = make("sky-more", "选落点或定位建筑", icon("labels") + "选点");
  more.setAttribute("aria-expanded", "false");
  more.setAttribute("aria-controls", "sky-lists");
  row.prepend(more);
  const options = document.createElement("div");
  options.id = "sky-lists";
  options.hidden = true;
  const point = el("pointHere");
  options.append(point, el("places"), el("topics"));
  function show(value: boolean) {
    options.hidden = !value;
    more.setAttribute("aria-expanded", String(value));
    motion.commit();
  }
  more.onclick = () => show(options.hidden);
  point.addEventListener("click", () => show(false));
  options.onchange = () => show(false);
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (
        !options.hidden &&
        !options.contains(e.target as Node) &&
        !more.contains(e.target as Node)
      )
        show(false);
    },
    true,
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && !options.hidden) {
        e.stopImmediatePropagation();
        show(false);
        more.focus();
      }
    },
    true,
  );
  views.append(options, el("tools").querySelector(".views")!, row);
  el("tools").remove();
  header.remove();
  const guide = el("guide").querySelector("dl")!;
  guide.insertAdjacentHTML(
    "afterbegin",
    "<dt>四角</dt><dd>点左上小地图朝北，拖动左下摇杆平移。点右上回正或摇杆中心，回到书香路东门上空。右下可切换全校鸟瞰或周边街区。</dd>",
  );
  for (const id of [
    "overview",
    "plan",
    "lake",
    "district",
    "browse",
    "gateBrowse",
    "trees",
    "labels",
    "perimeter",
  ]) {
    const b = el(id);
    b.setAttribute("aria-label", b.getAttribute("title") || b.textContent!);
  }
  const pad = cluster("sky-pad", "平移沙盘");
  const pivot = make("pad-center", "拖动平移，点按回正", "<i></i>");
  pad.append(pivot);
  const span = document.createElement("span");
  span.id = "sky-hint";
  span.innerHTML =
    "<kbd>拖动</kbd> 旋转　<kbd>右键</kbd> 平移　<kbd>滚轮</kbd> 缩放　<kbd>点空地</kbd> 落脚";
  stage.append(span);

  // Direction taps move one step. Holding the pad or dragging its centre
  // gives continuous screen-relative pan at a zoom-independent speed.
  let pointer: number | undefined,
    frame = 0,
    last = 0,
    dx = 0,
    dy = 0,
    moved = false;
  let center = false,
    startX = 0,
    startY = 0;
  function pan(x: number, y: number) {
    lens.adjust(1, 0, 0, -x, -y);
    motion.change();
  }
  function loop(t: number) {
    if (pointer === undefined) return;
    const dt = Math.max(0, Math.min((t - last) * 0.001, 0.06));
    last = t;
    if (Math.hypot(dx, dy) > 0.09) {
      moved = true;
      pan(dx * dt * 280, dy * dt * 280);
    }
    frame = requestAnimationFrame(loop);
  }
  function set(x: number, y: number) {
    const scale = Math.max(1, Math.hypot(x, y));
    dx = x / scale;
    dy = y / scale;
    pivot.style.transform = "translate(" + 48 * dx + "%," + 48 * dy + "%)";
  }
  function read(event: PointerEvent) {
    const r = pad.getBoundingClientRect();
    set(
      (event.clientX - r.left - r.width / 2) / (r.width * 0.32),
      (event.clientY - r.top - r.height / 2) / (r.height * 0.32),
    );
  }
  for (const [id, title, x, y] of [
    ["left", "向左平移", -1, 0],
    ["right", "向右平移", 1, 0],
    ["up", "向上平移", 0, -1],
    ["down", "向下平移", 0, 1],
  ] as const) {
    const btn = make("pad-" + id, title, icon("arrow"));
    btn.onclick = (event) => {
      if (event.detail === 0) {
        pan(40 * x, 40 * y);
        motion.commit();
      }
    };
    pad.append(btn);
  }
  pivot.onclick = (e) => {
    if (!e.detail) motion.reset();
  };
  pad.onpointerdown = (e) => {
    if (e.button !== 0 || pointer !== undefined) return;
    e.preventDefault();
    pointer = e.pointerId;
    pad.setPointerCapture(pointer);
    moved = false;
    center = pivot.contains(e.target as Node);
    startX = e.clientX;
    startY = e.clientY;
    if (!center) read(e);
    last = performance.now();
    if (Math.hypot(dx, dy) > 0.58) {
      pan(16 * dx, 16 * dy);
      moved = true;
    }
    frame = requestAnimationFrame(loop);
  };
  pad.onpointermove = (e) => {
    if (pointer !== e.pointerId) return;
    if (center && Math.hypot(e.clientX - startX, e.clientY - startY) < 4) return;
    center = false;
    read(e);
  };
  function stop(e?: PointerEvent) {
    if (pointer === undefined || (e && pointer !== e.pointerId)) return;
    const reset = e?.type === "pointerup" && center && !moved;
    pointer = undefined;
    cancelAnimationFrame(frame);
    set(0, 0);
    if (reset) motion.reset();
    else motion.commit();
  }
  pad.onpointerup = pad.onpointercancel = pad.onlostpointercapture = stop;
  window.addEventListener("blur", () => stop());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  return (district: boolean, streets?: StreetMap) => updateMap(lens, district, streets);
}

function compass(button: HTMLElement, redraw: () => void) {
  const map = document.createElement("canvas");
  map.width = map.height = 224;
  map.setAttribute("aria-hidden", "true");
  button.setAttribute("aria-label", "朝北");
  button.replaceChildren(map);
  const ctx = map.getContext("2d")!;
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 448;
  const p = sheet.getContext("2d")!;
  function paintCampus() {
    p.setTransform(1, 0, 0, 1, 224, 224);
    p.fillStyle = "#607966";
    p.fillRect(-224, -224, 448, 448);
    function path(points: Footprint) {
      p.beginPath();
      for (const [x, z] of points) p.lineTo(x, z);
    }
    path(boundary);
    p.fillStyle = "#8d9e71";
    p.fill();
    p.lineWidth = 5;
    p.strokeStyle = "#ffefd2";
    p.stroke();
    for (const feature of survey) {
      path(feature.p);
      if (["service", "footway", "residential"].includes(feature.kind)) {
        p.lineWidth = feature.kind === "residential" ? 6 : 3;
        p.strokeStyle = "#fae6c0";
        p.stroke();
      } else if (
        feature.kind === "building" ||
        feature.id === "470178167" ||
        feature.id === "470178157"
      ) {
        p.fillStyle =
          feature.id === "470178167"
            ? "#76becc"
            : feature.id === "470178157"
              ? "#ce9e76"
              : "#fff4df";
        p.fill();
      }
    }
  }
  let old = "";
  let campusReady = false;
  let cityReady = false;
  const city = document.createElement("canvas");

  // Safari can discard a backing canvas while the gallery covers the map.
  // Invalidate the layers as well as the pose, even if the camera never moved.
  // The normal render loop coalesces these signals and stays idle afterwards.
  function invalidate() {
    old = "";
    campusReady = cityReady = false;
    redraw();
  }
  for (const surface of [map, sheet, city]) surface.addEventListener("contextrestored", invalidate);
  el("world").addEventListener("webglcontextrestored", invalidate);
  el("projection").addEventListener("close", invalidate);
  window.addEventListener("resize", invalidate);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) invalidate();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) invalidate();
  });
  return (lens: Lens, district: boolean, streets?: StreetMap) => {
    const { x, z, yaw } = lens.pose;
    const key = [Math.round(x), Math.round(z), Math.round(yaw * 150), district, !!streets].join(
      "/",
    );
    if (old === key) return;
    old = key;
    ctx.save();
    ctx.fillStyle = "#38554b";
    ctx.fillRect(0, 0, 224, 224);
    ctx.translate(112, 112);
    ctx.rotate(yaw);
    const k = district ? 0.086 : 0.445;
    if (district && streets) {
      if (!cityReady) {
        city.width = city.height = 480;
        const paint = city.getContext("2d")!;
        paint.translate(240, 240);
        paint.scale(0.23, 0.23);
        streets.paint(paint);
        cityReady = true;
      }
      ctx.drawImage(city, (-240 * k) / 0.23, (-240 * k) / 0.23, (480 * k) / 0.23, (480 * k) / 0.23);
    }
    if (!campusReady) {
      paintCampus();
      campusReady = true;
    }
    ctx.drawImage(sheet, -224 * k, -224 * k, 448 * k, 448 * k);
    const a = Math.min(k, 89 / Math.max(1, Math.hypot(x, z)));
    ctx.beginPath();
    ctx.arc(a * x, a * z, 11, 0, 2 * Math.PI);
    ctx.fillStyle = "#b84c38";
    ctx.fill();
    ctx.strokeStyle = "#fff6d0";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.rotate(-theta);
    ctx.translate(0, -87);
    ctx.rotate(theta - yaw);
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fillStyle = "#143536";
    ctx.fill();
    ctx.font = "bold 23px system-ui";
    ctx.fillStyle = "#ffe7ac";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("N", 0, 0);
    ctx.restore();
  };
}
