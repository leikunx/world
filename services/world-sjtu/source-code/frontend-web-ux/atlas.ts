import * as T from "three";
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
} from "./ui";
import {
  type Place,
  routeUrl,
  params,
  requested,
  focus,
  place,
  clamp,
  wrap,
  places,
} from "./places";
import { canvas, type Display } from "./renderer";
import type { landscape } from "./landscape";
import type { Scheduler } from "./schedule";

interface CameraState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  width: number;
}
const radians = Math.PI / 180;
function parseView() {
  const values = (params.get("camera") || "").split(",").map(Number);
  if (values.length !== 6 || !values.every(Number.isFinite)) return;
  const [x, y, z, yaw, pitch, width] = values;
  if (
    Math.abs(x) > 2400 ||
    Math.abs(y) > 2400 ||
    z < -10 ||
    z > 180 ||
    Math.abs(yaw) > 7 ||
    pitch < 0.1 ||
    pitch > 1.571 ||
    width < 14 ||
    width > 5600
  )
    return;
  return { x, y, z, yaw, pitch, width };
}
const full = (top = false): CameraState => {
  const aspect = innerWidth / innerHeight;
  if (!top && aspect < 0.83)
    return {
      x: 154,
      y: 215,
      z: 0,
      yaw: Math.PI / 2 - 0.33,
      pitch: 1.02,
      width: Math.max(1500, 3150 * aspect),
    };
  return {
    x: 156,
    y: 197,
    z: 0,
    yaw: top ? 0 : -0.33,
    pitch: top ? Math.PI / 2 : 1.017,
    width: Math.min(5500, Math.max(2960, aspect * (top ? 2310 : 1800))),
  };
};
const framing = (p: Place, angle: number): CameraState => ({
  x: p.x,
  y: p.y,
  z: p.z,
  yaw: p.door.yaw + angle * Math.PI * 0.5,
  pitch: 0.53,
  width: Math.max(
    46,
    (p.id === 339 ? 43 : p.width) * (innerWidth < innerHeight ? 1.6 : 1.87),
    ((p.height * innerWidth) / innerHeight) * 2.5,
  ),
});
function str(v: CameraState) {
  return [v.x, v.y, v.z, v.yaw, v.pitch, v.width].map((n) => +n.toFixed(6)).join(",");
}
export async function start(view: Display, data: ReturnType<typeof landscape>, loop: Scheduler) {
  const { u, scene } = view;
  let white =
    params.get("mode") !== "sandbox" &&
    !(location.pathname === "/campus" && params.get("mode") == null);
  let selected = requested();
  let angle = [0, 1, 2, 3].includes(Number(params.get("angle"))) ? Number(params.get("angle")) : 0;
  const manual = parseView();
  let state = manual ?? (selected ? framing(selected, angle) : full(params.get("topic") === "top"));
  let labels = params.get("labels") !== "0",
    plants = params.get("plants") !== "0",
    auto = !manual && !selected;
  let top = params.get("topic") === "top";
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 9700);
  await data.first(state);
  const backdrop = box(ui, "canvas-labels");
  const corner = box(ui, "corner top left");
  const title = box(corner, "atlas glass");
  const label = box(title, "label");
  el(label, "h1", "", "上海交通大学");
  el(label, "span", "", "闵行校区 · 校园全景");
  const tabs = box(title, "tabs");
  const whiteBtn = button(tabs, "建筑白模", () => mode(true), "cube");
  const colorBtn = button(tabs, "全景沙盘", () => mode(false), "layers");
  credit(corner);
  const tools = box(ui, "corner top right tools");
  tool(tools, "分享当前视角", "share", () => {
    void share(sync());
  });
  tool(tools, "保存图片", "camera", () =>
    photograph(() => draw(0, false), canvas, selected?.name ?? "上海交大闵行校区"),
  );
  tool(tools, "操作说明", "question", help);
  button(tools, "返回漫游", () => location.assign(routeUrl("/")), "back", "primary glass");
  const lower = box(ui, "corner bottom left atlas-lower");
  const quick = box(lower, "quick glass");
  button(quick, "校园地点", search, "search", "primary");
  button(quick, "全校鸟瞰", () => home(false), "home");
  button(quick, "垂直俯视", () => home(true), "map");
  const hint = box(lower, "hint glass", "拖动旋转 · 右键平移 · 滚轮缩放");
  const ruler = el(hint, "span", "ruler");
  const settings = box(ui, "corner bottom right atlas-tools");
  const north = button(
    settings,
    "指向正北",
    () => {
      state.yaw = 0;
      change();
    },
    "north",
    "glass compass",
    true,
  );
  north.id = "north";
  el(north, "i", "", "N");
  tool(settings, "图层设置", "layers", layers);
  const zoomer = box(settings, "glass zoomer");
  button(zoomer, "放大", () => zoom(0.72), "plus", "", true);
  button(zoomer, "缩小", () => zoom(1 / 0.72), "minus", "", true);
  const details = box(ui, "glass info");
  const ray = new T.Raycaster();
  const labelsById = new Map<number, HTMLButtonElement>();
  const accent = new T.MeshBasicMaterial({
    color: 0xb52d38,
    transparent: true,
    opacity: 0.29,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    side: T.DoubleSide,
  });
  const highlight = new T.Group();
  scene.add(highlight);
  let lastPick = "";
  function outline() {
    const visible = data.meshes();
    const key = [selected?.id, ...visible.map((v) => v.id)].join();
    if (lastPick === key) return;
    lastPick = key;
    for (const m of [...highlight.children] as T.Mesh[]) {
      highlight.remove(m);
      m.geometry.dispose();
    }
    if (!selected) return;
    for (const m of visible) {
      const spans = m.geometry.userData.spans.filter(
        (s: { site: number }) => s.site === selected?.id,
      );
      if (!spans.length) continue;
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", m.geometry.getAttribute("position"));
      const indices = m.geometry.index!.array;
      const pos = m.geometry.getAttribute("position");
      const picked = new Uint32Array(
        spans.reduce((n: number, s: { start: number; end: number }) => n + s.end - s.start, 0),
      );
      let i = 0;
      for (const s of spans) {
        // The original gate object includes 147 metres of adjacent roadway.
        // Accentuate its architecture without tinting the road or the river.
        if (selected.id === 339) {
          for (let j = s.start; j < s.end; j += 3) {
            if (
              Math.max(pos.getY(indices[j]), pos.getY(indices[j + 1]), pos.getY(indices[j + 2])) <
              0.43
            )
              continue;
            picked.set(indices.subarray(j, j + 3), i);
            i += 3;
          }
        } else {
          picked.set(indices.subarray(s.start, s.end), i);
          i += s.end - s.start;
        }
      }
      if (!i) continue;
      geometry.setDrawRange(0, i);
      geometry.setIndex(new T.BufferAttribute(picked, 1));
      const object = new T.Mesh(geometry, accent);
      object.renderOrder = 5;
      highlight.add(object);
    }
  }
  let ready = false,
    resize = false,
    urlTimer = 0;
  function sync() {
    const url = new URL("/sky-view", location.href);
    url.searchParams.set("mode", white ? "whitebox" : "sandbox");
    if (selected) {
      url.searchParams.set("place", selected.key);
      url.searchParams.set("angle", String(angle));
    }
    if (top) url.searchParams.set("topic", "top");
    if (!labels) url.searchParams.set("labels", "0");
    if (!plants) url.searchParams.set("plants", "0");
    if (!auto) url.searchParams.set("camera", str(state));
    return url.href;
  }
  function change(manual = true, continuous = false) {
    if (manual) auto = false;
    state.x = clamp(state.x, -1500, 1820);
    state.y = clamp(state.y, -960, 1410);
    state.yaw = wrap(state.yaw);
    state.pitch = clamp(state.pitch, 0.14, Math.PI / 2);
    state.width = clamp(state.width, 14, 5500);
    if (manual) top = state.pitch > 1.569;
    loop.wake();
    clearTimeout(urlTimer);
    const remember = () => {
      const url = routeUrl(sync());
      if (url !== location.href) history.replaceState(null, "", url);
    };
    // Buttons must be reloadable immediately. Coalesce continuous gestures.
    if (continuous) urlTimer = window.setTimeout(remember, 180);
    else remember();
  }
  function mode(isWhite: boolean) {
    white = u.white.value = isWhite;
    toggle(whiteBtn, white);
    toggle(colorBtn, !white);
    document.body.dataset.model = white ? "whitebox" : "sandbox";
    canvas.dataset.model = document.body.dataset.model;
    document.title = (white ? "建筑白模" : "全景沙盘") + " · 上海交大闵行校区";
    document.querySelector<HTMLLinkElement>("link[rel=canonical]")!.href =
      location.origin + "/sky-view?mode=" + canvas.dataset.model;
    if (ready) {
      change(false);
      refine();
    }
  }
  function info() {
    details.replaceChildren();
    details.hidden = !selected;
    document.body.dataset.place = selected?.key ?? "";
    if (!selected) return;
    const p = selected;
    // A search or pin selection takes priority over background district detail.
    data.focus(p, state.width);
    const heading = box(details, "row");
    el(heading, "h2", "", p.name);
    button(heading, "关闭详情", () => home(false), "close", "subtle", true);
    void describe(details, p);
    const actions = box(details, "actions");
    button(
      actions,
      "换个角度",
      () => {
        angle = (angle + 1) % 4;
        state = framing(p, angle);
        change();
      },
      "compass",
    );
    button(
      actions,
      "从这里漫游",
      () => {
        location.assign(routeUrl("/?place=" + encodeURIComponent(p.key)));
      },
      "walk",
      "primary",
    );
  }
  function choose(p?: Place) {
    selected = p;
    angle = 0;
    if (p) state = framing(p, angle);
    info();
    change();
  }
  function home(up: boolean) {
    selected = undefined;
    angle = 0;
    auto = true;
    top = up;
    state = full(up);
    info();
    change(false);
  }
  function search() {
    directory(choose);
  }
  function help() {
    const b = modal("浏览校园", "about");
    el(
      b,
      "p",
      "",
      "按住左键拖动或单指滑动旋转，右键或按住 Shift 拖动平移。滚轮或双指缩放。方向键调整视角，按 M 查找地点，Esc 返回全校。",
    );
    el(
      b,
      "p",
      "",
      "点建筑或地名查看简介。切换白模与沙盘会保留机位。只有「从这里漫游」会改变步行位置。",
    );
    button(b, "模型与许可", credits, "cube");
  }
  function layers() {
    const b = modal("图层设置");
    const a = button(
      b,
      "地名标注",
      () => {
        labels = !labels;
        toggle(a, labels);
        change(false);
      },
      "pin",
      "switch",
    );
    toggle(a, labels);
    if (!white) {
      const t = button(
        b,
        "植被与街道设施",
        () => {
          plants = !plants;
          toggle(t, plants);
          refine();
          change(false);
        },
        "layers",
        "switch",
      );
      toggle(t, plants);
    }
  }
  function renderLabels() {
    const points = [
      ...(selected ? [selected] : []),
      ...focus.map(place),
      ...(state.width < 700 ? places : []),
    ];
    const occupied: number[][] = [];
    const seen = new Set<number>(),
      shown = new Set<number>();
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      small = w < 680;
    const regions = [corner, tools, lower, settings, details]
      .filter((el) => !el.hidden)
      .map((el) => el.getBoundingClientRect());
    if (labels)
      for (const p of points) {
        if (seen.has(p.id)) continue;
        seen.add(p.id);
        const v = new T.Vector3(p.x, p.z + p.height * 0.54, -p.y).project(camera);
        if (Math.abs(v.x) > 0.99 || Math.abs(v.y) > 0.99) continue;
        const x = Math.round(((v.x + 1) * w) / 2),
          y = Math.round(((1 - v.y) * h) / 2) - 18;
        const half = p.name.length * 6.7 + 16;
        if (x < half + 6 || x > w - half - 6 || y < 20 || y > h - 34) continue;
        if (
          regions.some(
            (r) =>
              x + half > r.left - 8 &&
              x - half < r.right + 8 &&
              y + 21 > r.top - 6 &&
              y - 15 < r.bottom + 9,
          )
        )
          continue;
        if (occupied.some(([a, b, c]) => Math.abs(a - x) < half + c + 17 && Math.abs(b - y) < 40))
          continue;
        let label = labelsById.get(p.id);
        if (!label) {
          label = button(backdrop, p.name, () => choose(p), undefined, "poi");
          label.dataset.id = String(p.id);
          label.onclick = (e) => {
            if (!e.detail) choose(p);
          };
          labelsById.set(p.id, label);
        }
        if (label.hidden) label.hidden = false;
        const transform = "translate3d(" + x + "px," + y + "px,0) translate(-50%,-50%)";
        if (label.style.transform !== transform) label.style.transform = transform;
        if (label.classList.contains("picked") !== (p === selected))
          label.classList.toggle("picked", p === selected);
        shown.add(p.id);
        occupied.push([x, y, half]);
        if (shown.size >= (small ? 5 : 12)) break;
      }
    for (const [id, label] of labelsById) if (!shown.has(id) && !label.hidden) label.hidden = true;
  }
  const pointers = new Map<number, { x: number; y: number; pan: boolean }>();
  let tap: { x: number; y: number; id?: number } | undefined;
  function worldDelta(x: number, y: number) {
    const c = Math.cos(state.yaw),
      s = Math.sin(state.yaw),
      m = state.width / canvas.clientWidth;
    y /= Math.sin(state.pitch);
    return { x: (x * c - y * s) * m, y: (-x * s - y * c) * m };
  }
  function pan(dx: number, dy: number) {
    const v = worldDelta(dx, dy);
    state.x -= v.x;
    state.y -= v.y;
  }
  function zoom(by: number, x = innerWidth / 2, y = innerHeight / 2, continuous = false) {
    const z = clamp(state.width * by, 14, 5500) / state.width;
    pan((x - innerWidth / 2) * (z - 1), (y - innerHeight / 2) * (z - 1));
    state.width *= z;
    change(true, continuous);
  }
  function touchState() {
    const [a, b] = [...pointers.values()];
    return b
      ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }
      : null;
  }
  function startTouch(e: PointerEvent) {
    if (isDialog() || e.button > 2) return;
    const id = (e.target as HTMLElement).closest<HTMLElement>(".poi")?.dataset.id;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button !== 0 || e.shiftKey });
    tap =
      pointers.size === 1 && e.button === 0
        ? { x: e.clientX, y: e.clientY, id: id ? Number(id) : undefined }
        : undefined;
  }
  canvas.onpointerdown = backdrop.onpointerdown = startTouch;
  canvas.oncontextmenu = backdrop.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointermove = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const before = touchState(),
      dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (tap && Math.hypot(tap.x - p.x, tap.y - p.y) > 5) tap = undefined;
    const after = touchState();
    if (before && after) {
      pan(after.x - before.x, after.y - before.y);
      if (before.d > 5 && after.d > 5) zoom(before.d / after.d, after.x, after.y, true);
    } else if (p.pan || e.shiftKey) pan(dx, dy);
    else if (!tap) {
      state.yaw -= dx * 0.005;
      state.pitch += dy * 0.005;
    }
    if (!tap) {
      change(true, true);
      loop.moving();
    }
  };
  function release() {
    pointers.clear();
    tap = undefined;
  }
  for (const e of ["blur", "sjtu:release", "pagehide", "resize"])
    window.addEventListener(e, release);
  document.addEventListener("visibilitychange", release);
  canvas.onpointerup = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    const hit = tap;
    tap = undefined;
    if (!hit || Math.hypot(hit.x - e.clientX, hit.y - e.clientY) > 6) return;
    if (hit.id) return choose(place(hit.id));
    ray.setFromCamera(
      new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2),
      camera,
    );
    const p = data.pick(ray);
    if (p || selected) choose(p);
  };
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (pointers.has(e.pointerId)) release();
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    zoom(
      Math.exp(clamp(e.deltaY * (e.deltaMode ? 16 : 1) * 0.0014, -0.7, 0.7)),
      e.clientX,
      e.clientY,
      true,
    );
  };
  for (const el of [canvas, backdrop]) el.addEventListener("wheel", wheel, { passive: false });
  window.addEventListener("keydown", (e) => {
    if (isDialog() || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.code) {
      case "ArrowLeft":
        state.yaw -= 0.1;
        break;
      case "ArrowRight":
        state.yaw += 0.1;
        break;
      case "ArrowDown":
        state.pitch -= 0.08;
        break;
      case "ArrowUp":
        state.pitch += 0.08;
        break;
      case "Escape":
      case "KeyR":
        return home(false);
      case "Equal":
      case "NumpadAdd":
        return zoom(0.74);
      case "Minus":
      case "NumpadSubtract":
        return zoom(1 / 0.74);
      case "KeyM":
        return search();
      default:
        return;
    }
    e.preventDefault();
    change(true, e.repeat);
  });
  window.addEventListener("resize", () => {
    resize = true;
  });
  function refine() {
    ready = true;
    data.refine(state, state.width, state.yaw, white, plants, true);
  }
  function draw(_dt: number, moving: boolean) {
    if (resize) {
      if (auto) state = full(top);
      resize = false;
    }
    const ratio = view.size(moving);
    const { x, y, z, yaw, pitch, width } = state;
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = width / 2 / ratio;
    camera.bottom = -camera.top;
    camera.rotation.set(-pitch, -yaw, 0, "YXZ");
    camera.position.set(x, z, -y).addScaledVector(camera.getWorldDirection(new T.Vector3()), -4600);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    canvas.dataset.view = str(state);
    north.style.setProperty("--north", -yaw + "rad");
    const m = (width / canvas.clientWidth) * 64;
    const scale = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find((n) => n >= m) ?? 2000;
    const barWidth = (scale / m) * 64 + "px",
      caption = scale + " m";
    if (ruler.style.width !== barWidth) ruler.style.width = barWidth;
    if (ruler.textContent !== caption) ruler.textContent = caption;
    if (ready) data.refine(state, width, yaw, white, plants);
    u.hazeRate.value = width > 405 ? 1 : 0;
    outline();
    view.draw(camera, x, y, width);
    renderLabels();
    return false;
  }
  mode(white);
  info();
  return {
    draw,
    refine,
    status: () => ({ camera: str(state), selected: selected?.id, white, plants, labels }),
  };
}
