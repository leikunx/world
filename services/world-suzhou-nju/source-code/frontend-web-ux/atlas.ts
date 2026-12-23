import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { elevation } from "./elevation";
import { buildingAt, pickCampus } from "./picking";
import { overviewScale } from "./camera-depth";
import { TourClock } from "./tour-clock";
import { createTourView } from "./tour-view";
import { credits } from "./credits";
import {
  options,
  landmarks,
  places,
  searchPlaces,
  inside,
  nearest,
  spawn,
  getSaved,
  formatDistance,
  distance,
  type Point,
  type Place,
} from "./places";
import {
  add,
  byId as el,
  button,
  closeSheet,
  download,
  icon,
  keyTarget,
  openSheet,
  share,
  write,
} from "./ui";
import type { World, MapMode } from "./campus";

const view = (x: number, z: number, h = 0) => new T.Vector3(x, h + elevation(x, z), z);
const shortName = (name: string) => name.split("（")[0];

export function atlas(world: World) {
  const views: [string, T.Vector3, T.Vector3][] = [
    ["全景", view(-8, -2), new T.Vector3(33, 1490, 905)],
    ["南门", view(-376, 525, 2), new T.Vector3(21, 68, 133)],
    ["西区图书馆", view(-376, 297, 14), new T.Vector3(-65, 70, 128)],
    ["北大楼", view(-134, 93, 14), new T.Vector3(45, 72, 126)],
    ["镜心湖", view(-124, 302), new T.Vector3(65, 104, 195)],
    ["学术轴西端门楼", view(-650, 221, 6), new T.Vector3(-82, 35, 24)],
    ["西区田径场", view(-450, -134, 4), new T.Vector3(78, 189, 127)],
    ["庄里山", view(125, 95, 8), new T.Vector3(140, 275, 205)],
    ["南雍楼", view(210, -155, 14), new T.Vector3(-135, 96, 152)],
    ["天枢楼", view(112, -244, 14), new T.Vector3(152, 65, -38)],
    ["科创大厦", view(494, 231, 22), new T.Vector3(-104, 96, 181)],
    ["国际学术交流中心", view(573, 400, 14), new T.Vector3(78, 145, 190)],
  ];
  const { camera, canvas, frames, model } = world;
  const markerRoot = el<HTMLElement>("markers");
  const controls = new OrbitControls(camera, markerRoot);
  controls.maxPolarAngle = 1.47;
  controls.minPolarAngle = 0.0001;
  controls.minDistance = 14;
  controls.maxDistance = 7900;
  controls.zoomToCursor = true;
  controls.screenSpacePanning = false;
  const target = controls.target;
  const status = el("status"),
    tour = el("tour"),
    exitTour = el("exitTour"),
    picker = el<HTMLSelectElement>("site"),
    nav = document.querySelector("nav")!;
  const hint = () =>
    matchMedia("(pointer:coarse)").matches ? "单指拖动 · 双指缩放" : "拖动旋转　右键平移　滚轮缩放";
  const clock = new TourClock();
  let updateTour: Awaited<ReturnType<typeof createTourView>> | undefined;
  let tripType: "flight" | "walk" = "flight",
    generation = 0;
  let active = false,
    mode: MapMode = "whitebox",
    selected: Place | undefined,
    angle = 0;
  let forest = true,
    labels = true,
    relief = false,
    automatic = true,
    interacting = false;
  let location = getSaved() ?? spawn;
  const center = new T.Vector3(),
    eye = new T.Vector3();
  let saved = false,
    wasAuto = false,
    wasChosen: Place | undefined,
    touring: "idle" | "running" | "paused" = "idle";
  const originalLabel = tour.innerHTML;
  const press = (id: string, on: boolean) => el(id).setAttribute("aria-pressed", String(on));
  const orbit = () => camera.position.clone().sub(target);
  const update = () => {
    controls.update();
    frames.request();
  };
  const fit = () => {
    target.copy(views[0][1]);
    camera.position
      .copy(views[0][2])
      .multiplyScalar(overviewScale(camera.aspect) * (innerHeight < 510 ? 1.2 : 1))
      .add(target);
    update();
  };
  const mark = (i: number) =>
    Array.from(nav.children).forEach((n, j) => n.setAttribute("aria-pressed", String(i === j)));
  function unselect() {
    selected = undefined;
    picker.value = "";
    el("card").hidden = true;
    mark(-1);
    write(status, hint());
    frames.request();
  }
  function stopTour(restore = true) {
    generation++;
    if (touring === "idle") return;
    frames.cancel();
    touring = "idle";
    clock.reset();
    controls.enabled = active;
    exitTour.hidden = true;
    el("skipTour").hidden = true;
    el("start").hidden = false;
    tour.innerHTML = originalLabel;
    if (restore) {
      automatic = wasAuto;
      camera.position.copy(eye);
      target.copy(center);
      if (automatic) fit();
      else update();
      if (wasChosen) select(wasChosen, false);
      else unselect();
    }
    el("markers").hidden = false;
    frames.request();
  }
  function focus(i: number) {
    stopTour(false);
    unselect();
    automatic = i === 0;
    if (automatic) fit();
    else {
      const [name, point, offset] = views[i];
      target.copy(point);
      camera.position
        .copy(offset)
        .multiplyScalar(Math.max(1, 0.8 / camera.aspect))
        .add(target);
      update();
      const found = places.find((p) => p.name.startsWith(name));
      if (found) select(found, false);
    }
    mark(i);
    frames.request();
  }
  views.forEach(([name], i) => button(nav, name, () => focus(i)));
  function select(p: Place, position = true) {
    stopTour(false);
    if (position) automatic = false;
    selected = p;
    mark(-1);
    const i = options.indexOf(p);
    picker.value = i < 0 ? "" : String(i);
    const h = elevation(p.x, p.z);
    if (position) {
      target.set(p.x, h + (p.category === "校门与风景" ? 2 : 12), p.z);
      const radius = Math.max(58, p.w, p.d) * Math.max(1, 0.71 / camera.aspect);
      const phi = (angle * Math.PI) / 2 + 0.22 + (p.angle ?? 0);
      camera.position
        .set(Math.sin(phi) * radius * 1.24, radius * 0.76, Math.cos(phi) * radius * 1.24)
        .add(target);
      update();
    }
    write(el("cardKind"), p.category + "　·　机位 " + (angle + 1) + " / 4");
    write(el("cardName"), p.name);
    write(
      el("cardText"),
      "距当前位置 " +
        formatDistance(distance(location, p.landing ?? p)) +
        "　·　相对高程约 " +
        Math.round(h) +
        " 米",
    );
    write(status, p.name + " · 相对高程约 " + Math.round(h) + " 米");
    el("card").hidden = false;
    el("layerPanel").hidden = true;
    frames.request();
  }
  const choose = (p: Place) => {
    angle = 0;
    select(p);
  };
  options.forEach((p, i) => picker.add(new Option(p.name, String(i))));
  picker.onchange = () => {
    if (!picker.value) focus(0);
    else choose(options[Number(picker.value)]);
    picker.blur();
  };
  el("dismiss").onclick = unselect;
  el("angle").onclick = () => {
    if (selected) {
      angle = (angle + 1) % 4;
      select(selected);
    }
  };
  el("visit").onclick = () => world.play("fly", selected);
  el("land").onclick = () => world.play("walk", selected);
  el("guide").onclick = () => world.play("guide", selected);
  el("start").onclick = () => world.play("start");
  el("resume").onclick = el("back").onclick = () => world.play("resume");
  const toggleMode = (next: MapMode) => {
    if (mode !== next) {
      stopTour();
      world.openMap(next, selected);
    }
  };
  el("whitebox").onclick = () => toggleMode("whitebox");
  el("sandbox").onclick = () => toggleMode("sandbox");
  function search() {
    pause();
    const body = openSheet("查找校园地点");
    const input = add(body, "input");
    input.placeholder = "输入地名、楼号或英文别名";
    input.type = "search";
    input.setAttribute("aria-label", "搜索地点");
    const row = add(body, "div", "", "categories"),
      list = add(body, "div", "", "list");
    const kinds = ["", "教学科研", "宿舍", "生活", "运动与休闲", "校门与风景"];
    let category = "";
    for (const kind of kinds)
      button(row, kind || "全部", () => {
        category = kind;
        refresh();
      });
    function refresh() {
      list.replaceChildren();
      list.scrollTop = 0;
      Array.from(row.children).forEach((b, i) =>
        b.setAttribute("aria-pressed", String(category === kinds[i])),
      );
      const matches = searchPlaces(input.value, category);
      for (const p of matches) {
        const b = button(list, p.name, () => {
          closeSheet();
          choose(p);
        });
        add(b, "small", formatDistance(distance(location, p.landing ?? p)));
      }
      if (!matches.length) add(list, "p", "没有匹配地点，试试“图书馆”或“南门”。");
    }
    refresh();
    input.oninput = refresh;
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        if (!e.repeat) list.querySelector("button")?.click();
      }
    };
    input.focus();
  }
  el("search").onclick = search;
  function layers() {
    press("labels", labels);
    press("trees", forest && mode === "sandbox");
    press("contours", relief);
    el("trees").disabled = mode === "whitebox";
    el("reliefKey").hidden = !relief;
    world.layer(forest, relief);
  }
  el("layers").onclick = () => {
    el("layerPanel").hidden = !el("layerPanel").hidden;
  };
  el("labels").onclick = () => {
    labels = !labels;
    layers();
  };
  el("trees").onclick = () => {
    forest = !forest;
    layers();
  };
  el("contours").onclick = () => {
    relief = !relief;
    layers();
  };
  function drag(pan: boolean) {
    controls.mouseButtons.LEFT = pan ? T.MOUSE.PAN : T.MOUSE.ROTATE;
    controls.mouseButtons.RIGHT = pan ? T.MOUSE.ROTATE : T.MOUSE.PAN;
    controls.touches.ONE = pan ? T.TOUCH.PAN : T.TOUCH.ROTATE;
    press("pan", pan);
    press("rotate", !pan);
  }
  el("pan").onclick = () => drag(true);
  el("rotate").onclick = () => drag(false);
  const zoom = (factor: number) => {
    stopTour();
    automatic = false;
    const delta = orbit();
    const length = delta.length();
    const next = T.MathUtils.clamp(length * factor, controls.minDistance, controls.maxDistance);
    if (Math.abs(length - next) < 1e-6) return;
    camera.position.copy(delta.setLength(next)).add(target);
    update();
  };
  el("plus").onclick = () => zoom(0.72);
  el("minus").onclick = () => zoom(1 / 0.72);
  function rotate(over: boolean) {
    stopTour();
    automatic = false;
    const phi = over ? (controls.getPolarAngle() < 0.05 ? 0.77 : 0.001) : controls.getPolarAngle();
    const theta = over ? controls.getAzimuthalAngle() : 0;
    camera.position.setFromSphericalCoords(orbit().length(), phi, theta).add(target);
    update();
  }
  el("north").onclick = () => rotate(false);
  el("top").onclick = () => rotate(true);
  el("fit").onclick = () => focus(0);
  function locate() {
    stopTour(false);
    automatic = false;
    unselect();
    target.copy(view(location.x, location.z));
    camera.position.set(0, 176, 118).add(target);
    update();
    write(status, "我的位置 · " + nearest(location).place.name + "附近");
  }
  el("locate").onclick = locate;
  function link() {
    const url = new URL(
      mode === "sandbox" ? "/sky_view?mode=sandbox" : "/sky_view",
      window.location.origin,
    );
    if (selected && places.includes(selected)) url.searchParams.set("place", selected.key);
    if (selected?.key === "custom")
      url.searchParams.set("point", [selected.x, selected.z].join(","));
    url.searchParams.set("angle", String(angle + 1));
    url.searchParams.set(
      "camera",
      [...camera.position.toArray(), ...target.toArray()].map((n) => n.toFixed(3)).join(","),
    );
    url.searchParams.set("layers", [labels, forest, relief].map(Number).join(""));
    share(url.href);
  }
  el("share").onclick = link;
  el("aerial").onclick = () =>
    download(world.photo(), "南大苏州-" + (selected?.name ?? "校园全景"));
  el("mapHelp").onclick = () => {
    pause();
    const body = openSheet("地图指南");
    add(
      body,
      "p",
      "点建筑、地名或空地选择落点。查地点支持中文、楼号和常用英文别名。换机位可以从四个方向查看同一栋楼。",
    );
    add(body, "h3", "移动镜头");
    add(
      body,
      "p",
      "单指拖动，双指平移或缩放。可选旋转或平移。键盘方向键平移，＋ / − 缩放，N 朝北，V 切换俯视，Home 全览，C 回到我的位置。",
    );
    add(body, "h3", "继续旅行");
    add(
      body,
      "p",
      "M 返回漫游，P 保存鸟瞰图，/ 查地点。查看地图不影响漫游进度。建筑与相对高程来自 SpatiaOS 原作场景，仅供游玩。",
    );
    credits(body);
    button(body, "开始南门计时", () => world.play("race"), "solid");
  };
  const me = button(markerRoot, "", () => {});
  me.onclick = (event) => {
    if (!event.detail) locate();
  };
  me.id = "me";
  me.setAttribute("aria-label", "回到我的位置");
  icon(add(me, "i"), "arrow");
  const maxLabels = 18;
  const projected = new Map<Place, string>();
  const displayed = new Map<Place, HTMLButtonElement>();
  const assigned = new WeakMap<HTMLButtonElement, Place>();
  const spare = Array.from({ length: maxLabels }, () => {
    const b = add(markerRoot, "button");
    b.hidden = true;
    b.onclick = (event) => {
      const place = assigned.get(b);
      if (!event.detail && place) choose(place);
    };
    return b;
  }).reverse();

  // Project the actual remaining turns from the walking planner. No path is
  // inferred from a straight bearing, and standalone maps load no pathfinder.
  const line = el<SVGPathElement>("courseLine");
  let routePoints: T.Vector3[] = [];
  let viewportWidth = 0,
    viewportHeight = 0;
  function trail() {
    if (!routePoints.length) return;
    const screen = new T.Vector3();
    let d = "",
      connected = false;
    for (const pt of routePoints) {
      screen.copy(pt).project(camera);
      if (screen.z < -1 || screen.z > 1) {
        connected = false;
        continue;
      }
      d +=
        (connected ? "L" : "M") +
        Math.round(((screen.x + 1) * viewportWidth) / 2) +
        " " +
        Math.round(((1 - screen.y) * viewportHeight) / 2);
      connected = true;
    }
    if (line.getAttribute("d") !== d) line.setAttribute("d", d);
  }
  const point = new T.Vector3();
  const boxes: number[][] = [];
  function project(p: Point, height: number, w: number, h: number, important = false) {
    point.set(p.x, elevation(p.x, p.z) + height, p.z).project(camera);
    const x = Math.round((point.x + 1) * 0.5 * viewportWidth),
      y = Math.round((1 - point.y) * 0.5 * viewportHeight);
    if (
      point.z > 1 ||
      point.z < -1 ||
      x < w / 2 + 5 ||
      x > viewportWidth - w / 2 - 5 ||
      y < 58 ||
      y > viewportHeight - 56
    )
      return;
    const r = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
    if (
      !important &&
      boxes.some((b) => r[0] < b[2] + 8 && r[2] > b[0] - 8 && r[1] < b[3] + 6 && r[3] > b[1] - 6)
    )
      return;
    boxes.push(r);
    return "translate(" + x + "px," + y + "px) translate(-50%,-50%)";
  }
  const panels = [
    el("finder"),
    el("card"),
    el("mapTools"),
    nav,
    document.querySelector("header")!,
    document.querySelector("footer")!,
  ];
  let bounds: number[][] | undefined;
  // Moving labels must not trigger a fresh layout of the controls each frame.
  const observer = new ResizeObserver(() => {
    bounds = undefined;
    if (active && touring === "idle") frames.request();
  });
  for (const panel of panels) observer.observe(panel);
  let lastMeters = 0;
  const compactOrder = Array.from(
    new Set([
      landmarks[2],
      landmarks[8],
      landmarks[13],
      landmarks[12],
      landmarks[10],
      ...landmarks,
    ]),
  );
  const renderedEye = new T.Vector3();
  const renderedTarget = new T.Vector3();
  function afterFrame() {
    if (!active || touring !== "idle") return;
    renderedEye.copy(camera.position);
    renderedTarget.copy(target);
    // Reading viewport dimensions between label writes forces synchronous
    // style updates on mobile. Use the same snapshot for the entire frame.
    viewportWidth = innerWidth;
    viewportHeight = innerHeight;
    bounds ??= panels
      .filter((n) => !n.hidden)
      .map((node) => {
        const r = node.getBoundingClientRect();
        return [r.left, r.top, r.right, r.bottom];
      });
    boxes.length = 0;
    boxes.push(...bounds);
    trail();
    const azimuth = controls.getAzimuthalAngle();
    el("north").style.transform = "rotate(" + azimuth + "rad)";
    write(el("top"), controls.getPolarAngle() < 0.05 ? "3D" : "2D");
    const dist = controls.getDistance(),
      meters = (2 * dist * Math.tan((camera.fov * Math.PI) / 360)) / viewportHeight;
    if (Math.abs(meters - lastMeters) > 1e-6) {
      lastMeters = meters;
      const scale =
        [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]
          .filter((s) => s / meters < (viewportWidth < 620 ? 60 : 96))
          .at(-1) ?? 1;
      el("scale").style.width = scale / meters + "px";
      write(el("scale"), formatDistance(scale));
    }
    const spot = project(location, 3, 36, 36);
    if (me.hidden !== !spot) me.hidden = !spot;
    if (spot) {
      me.style.transform = spot;
      (me.firstElementChild as HTMLElement).style.transform =
        "rotate(" + (location.yaw + azimuth) + "rad)";
    }
    projected.clear();
    const compact = viewportWidth < 620;
    const order = compact && dist > 1050 ? compactOrder : places;
    if (labels)
      for (const p of selected ? [selected, ...order] : order) {
        if (p !== selected && dist > 1050 && !landmarks.includes(p)) continue;
        const name = shortName(p.name),
          transform = project(
            p,
            p.category === "校门与风景" ? 4 : 20,
            name.length * (compact ? 11 : 13) + (compact ? 22 : 28),
            compact ? 22 : 28,
          );
        if (!transform) continue;
        projected.set(p, transform);
        if (projected.size >= (compact ? 8 : maxLabels)) break;
      }
    // Only recycle a label when its own point leaves the view. Renumbering
    // every later button on a single occlusion repaints unrelated labels
    // and can change the destination under keyboard focus.
    for (const [place, node] of displayed) {
      if (projected.has(place)) continue;
      displayed.delete(place);
      assigned.delete(node);
      if (document.activeElement === node) node.blur();
      spare.push(node);
    }
    for (const [place, transform] of projected) {
      let b = displayed.get(place);
      if (!b) {
        b = spare.pop()!;
        displayed.set(place, b);
        assigned.set(b, place);
        write(b, shortName(place.name));
        if (b.hidden) b.hidden = false;
      }
      b.style.transform = transform;
      b.classList.toggle("active", place === selected);
    }
    for (const b of spare) if (!b.hidden) b.hidden = true;
  }
  function custom(x: number, z: number) {
    return {
      x,
      z,
      w: 6,
      d: 6,
      key: "custom",
      category: "自选落点",
      name: shortName(nearest({ x, z }).place.name) + "附近",
    };
  }
  const ray = new T.Raycaster();
  let tap: PointerEvent | undefined;
  const touches = new Set<number>();
  function cancelGesture() {
    if (!touches.size && !interacting) return;
    tap = undefined;
    interacting = false;
    for (const id of touches) {
      if (markerRoot.hasPointerCapture(id)) markerRoot.releasePointerCapture(id);
    }
    touches.clear();
    // A release in another tab never reaches this document. Reconnecting
    // OrbitControls clears its pending pointers without resetting the camera.
    controls.connect(markerRoot);
  }
  window.addEventListener("blur", cancelGesture);
  markerRoot.addEventListener("lostpointercapture", (e) => {
    if (touches.has(e.pointerId)) cancelGesture();
  });
  markerRoot.addEventListener("pointerdown", (event) => {
    if (!active) return;
    touches.add(event.pointerId);
    tap = touches.size === 1 && event.button === 0 && event.isPrimary ? event : undefined;
  });
  markerRoot.addEventListener("pointermove", (event) => {
    if (tap && Math.hypot(event.clientX - tap.clientX, event.clientY - tap.clientY) > 5)
      tap = undefined;
  });
  markerRoot.addEventListener("pointercancel", (e) => {
    touches.delete(e.pointerId);
    tap = undefined;
  });
  markerRoot.addEventListener("pointerup", (e) => {
    touches.delete(e.pointerId);
    const start = tap;
    tap = undefined;
    if (
      !active ||
      touring !== "idle" ||
      !start ||
      e.pointerId !== start.pointerId ||
      Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 5
    )
      return;
    const label = (start.target as Element)?.closest("button");
    if (label) {
      if (label === me) locate();
      else {
        const place = assigned.get(label);
        if (place) choose(place);
      }
      return;
    }
    ray.setFromCamera(
      new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2),
      camera,
    );
    const hit = pickCampus(ray.ray, model);
    if (!hit) return;
    const { x, z } = hit.point;
    if (!inside(x, z)) return;
    // The author's label can be offset from a roof or entrance. Use the
    // mesh association first and keep shared sites and open ground spatial.
    const code = buildingAt(hit.mesh, hit.faceIndex);
    const building = code && places.find((p) => p.key === code);
    if (building) return choose(building);
    const matching = places
      .filter((p) => {
        const dx = x - p.x,
          dz = z - p.z,
          a = p.angle ?? 0;
        return (
          Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) <= p.w / 2 + 2 &&
          Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) <= p.d / 2 + 2
        );
      })
      .sort((a, b) => distance(a, { x, z }) - distance(b, { x, z }));
    if (matching.length) choose(matching[0]);
    else {
      angle = 0;
      select(custom(x, z), false);
    }
  });
  controls.addEventListener("start", () => {
    interacting = true;
  });
  controls.addEventListener("end", () => {
    interacting = false;
  });
  controls.addEventListener("change", () => {
    if (active) {
      if (interacting) {
        // OrbitControls can report tiny rounding errors as zoom changes at
        // either limit. Keep the sharp frame until the view actually moves.
        if (
          camera.position.distanceToSquared(renderedEye) < 1e-16 &&
          target.distanceToSquared(renderedTarget) < 1e-16
        )
          return;
        automatic = false;
        frames.motion();
      }
      frames.request();
    }
  });
  function tick(now: number) {
    if (touring !== "running" || !active) return;
    const t = clock.advance(now);
    updateTour!(t, camera.position, target);
    camera.lookAt(target);
    write(
      status,
      (tripType === "walk"
        ? "仁园至北大楼 · " + (3.54 * t).toFixed(2) + " km"
        : "东西区航线 · " + Math.round(t * 100) + "%") + " · 可暂停",
    );
    frames.motion();
    frames.draw();
    if (t < 1) frames.animate(tick, 30);
    else stopTour();
  }
  function pause() {
    cancelGesture();
    if (touring !== "running") return;
    frames.cancel();
    touring = "paused";
    frames.request();
    write(tour, "继续漫游");
    write(status, "已暂停 · " + Math.round(clock.progress * 100) + "%");
  }
  async function begin(route: "flight" | "walk") {
    const id = ++generation;
    closeSheet();
    write(status, "正在载入原作路线…");
    try {
      const view = await createTourView(route);
      if (id !== generation || !active) return;
      tripType = route;
      updateTour = view;
      clock.durationMs = route === "flight" ? 120000 : 360000;
      beginPlayback();
    } catch {
      write(status, "路线未载入，请重试");
    }
  }
  tour.onclick = () => {
    if (touring !== "idle") return beginPlayback();
    const sheet = openSheet("山水之间 · 原作导览");
    add(
      sheet,
      "p",
      "沿作者的镜头穿越东区、庄里山和西区。可暂停、跳到下一段或退出，漫游位置保持不变。",
    );
    const row = add(sheet, "div", "", "row");
    button(row, "连续航线 · 2 分钟", () => void begin("flight"), "solid");
    button(row, "仁园至北大楼 · 3.54 km", () => void begin("walk"));
    credits(sheet);
  };
  el("skipTour").onclick = () => {
    if (touring === "idle") return;
    clock.skip(performance.now());
    if (touring === "running") tick(performance.now());
    else {
      updateTour!(clock.progress, camera.position, target);
      camera.lookAt(target);
      frames.request();
      write(status, "已暂停 · " + Math.round(clock.progress * 100) + "%");
    }
  };
  function beginPlayback() {
    if (touring === "running") return pause();
    if (touring === "idle") {
      eye.copy(camera.position);
      center.copy(target);
      wasAuto = automatic;
      wasChosen = selected;
      automatic = false;
      unselect();
      exitTour.hidden = false;
      el("skipTour").hidden = false;
      el("start").hidden = true;
      el("markers").hidden = true;
      line.removeAttribute("d");
    }
    touring = "running";
    controls.enabled = false;
    write(tour, "暂停漫游");
    const now = performance.now();
    clock.resume(now);
    tick(now);
    // A route requested before suspension can finish loading while away.
    if (!frames.visible) pause();
  }
  exitTour.onclick = () => stopTour();
  window.addEventListener("pagehide", pause);
  window.addEventListener("nju-pause", pause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  window.addEventListener("keydown", (e) => {
    // A cached scene can finish switching between window listeners on one
    // keydown. Never claim M or Escape again in the newly active scene.
    if (e.defaultPrevented || !active || !frames.visible || keyTarget(e)) return;
    const arrows: Record<string, number[]> = {
      ArrowUp: [0, -1],
      KeyW: [0, -1],
      ArrowDown: [0, 1],
      KeyS: [0, 1],
      ArrowRight: [1, 0],
      KeyD: [1, 0],
      ArrowLeft: [-1, 0],
      KeyA: [-1, 0],
    };
    const delta = arrows[e.code];
    if (delta) {
      e.preventDefault();
      stopTour();
      automatic = false;
      const step = new T.Vector3(delta[0], 0, delta[1])
        .applyAxisAngle(new T.Vector3(0, 1, 0), controls.getAzimuthalAngle())
        .multiplyScalar(orbit().length() * 0.038);
      target.add(step);
      camera.position.add(step);
      update();
      return;
    }
    if (e.repeat) return;
    if (e.code === "Escape") {
      e.preventDefault();
      if (touring !== "idle") stopTour();
      else if (!el("layerPanel").hidden) el("layerPanel").hidden = true;
      else if (selected) unselect();
      else world.play("resume");
    }
    const id = (
      {
        Slash: "search",
        KeyC: "locate",
        KeyV: "top",
        KeyH: "mapHelp",
        KeyN: "north",
        Home: "fit",
        KeyP: "aerial",
        KeyM: "back",
        Equal: "plus",
        Minus: "minus",
      } as Record<string, string>
    )[e.code];
    if (id) {
      e.preventDefault();
      el(id).click();
    }
  });
  return {
    enter(next: MapMode, place?: Place) {
      active = true;
      mode = next;
      el("atlas").hidden = false;
      controls.enabled = true;
      camera.fov = 44;
      camera.updateProjectionMatrix();
      press("whitebox", mode === "whitebox");
      press("sandbox", mode === "sandbox");
      const trip = world.route(),
        pose = getSaved();
      location = pose ?? spawn;
      routePoints =
        trip && trip.via.length ? [trip.start, ...trip.via].map((pt) => view(pt.x, pt.z, 1)) : [];
      line.removeAttribute("d");
      el("resume").hidden = !pose && !trip;
      write(el("resume"), trip ? "继续指路" : "继续上次");

      const params = new URLSearchParams(window.location.search);
      if (saved) {
        automatic = wasAuto;
        camera.position.copy(eye);
        target.copy(center);
        update();
        if (place && place !== wasChosen) choose(place);
        else if (wasChosen) select(wasChosen, false);
        else if (automatic) fit();
      } else {
        focus(0);
        if (place) choose(place);
      }
      const state = params.get("layers");
      if (state && /^[01]{3}$/.test(state)) {
        [labels, forest, relief] = [...state].map((c) => c === "1");
      }
      layers();
      const xy = params.get("point")?.split(",").map(Number);
      if (xy?.length === 2 && inside(xy[0], xy[1])) choose(custom(xy[0], xy[1]));
      const n = Number(params.get("angle"));
      if (selected && Number.isInteger(n) && n > 0 && n < 5) {
        angle = n - 1;
        select(selected);
      }
      const values = params.get("camera")?.split(",").map(Number);
      if (
        values?.length === 6 &&
        values.every((n) => Number.isFinite(n) && Math.abs(n) < 10000) &&
        values[1] > values[4] &&
        Math.abs(values[3]) < 2500 &&
        Math.abs(values[5]) < 2500
      ) {
        automatic = false;
        camera.position.fromArray(values);
        target.fromArray(values, 3);
        update();
      }
      el("layerPanel").hidden = true;
    },
    stop() {
      if (!active) return;
      stopTour();
      center.copy(target);
      eye.copy(camera.position);
      wasAuto = automatic;
      wasChosen = selected;
      saved = true;
      active = false;
      controls.enabled = false;
      cancelGesture();
      el("atlas").hidden = true;
    },
    resize() {
      bounds = undefined;
      lastMeters = 0;
      if (active && automatic) fit();
    },
    target,
    get touring() {
      return touring !== "idle";
    },
    close() {
      return controls.getDistance() < 420;
    },
    afterFrame,
  };
}
