import { beforeStand, edition, editionQuery, revisedGround } from "../edition";
import { isChengdeReserveSearch } from "../chengde-floors";
import "./atlas.css";
import * as T from "three";
import { onSite } from "../district/extent";
import {
  buildings,
  streets,
  catalog,
  campusCount,
  gates,
  topics,
  locate,
  angleIndex,
  type Landmark,
  type Topic,
} from "./catalog";
import { el, icon, shell } from "./shell";
import { lens, readPose, serialize, viewpoint, type Pose, type Preset } from "./camera";
import { loadLayer, type Layer, type Model } from "./layers";
import { skyControls } from "./sky";
import { input } from "./input";
import { labels } from "./labels";
import { picker, groundPicker } from "./picking";
import { directory, drawings } from "./directory";
import { fronts } from "./elevation-list";
import {
  clockPlaqueWalkHref,
  clockPlaqueLabel,
  clockPlaquePlace,
  isClockPlaqueSearch,
} from "./clock-plaque";

const pressed = (id: string, value: boolean) => el(id).setAttribute("aria-pressed", String(value));
const active = (id: string) => el(id).getAttribute("aria-pressed") === "true";
const button = (id: string) => el<HTMLButtonElement>(id);
const select = (id: string) => el<HTMLSelectElement>(id);
const title = (model: Model) => (model === "white" ? "建筑白模" : "全景沙盘");

export async function openCampus() {
  const params = new URLSearchParams(location.search);
  const canvas = el<HTMLCanvasElement>("world");
  const mount = shell(canvas);
  const card = el("detail");
  const compact = matchMedia("(pointer:coarse)").matches || Math.min(innerWidth, innerHeight) < 500;
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: compact ? "low-power" : "high-performance",
  });
  renderer.shadowMap.enabled = true;
  // Hardware depth comparison can shade the entire light frustum on mobile
  // WebKit. The compact renderer samples the same depth map directly.
  renderer.shadowMap.type = compact ? T.BasicShadowMap : T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const lensState = lens(canvas, card);
  const pick = picker(canvas, lensState.view);
  const targetPin = groundPicker(canvas, pick);
  const pins = labels(lensState, (l) =>
    choose(l, undefined, l === selected && l.alternate ? angle : 0),
  );
  const showSheet = drawings();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const models = new Map<Model, Promise<Layer>>();
  let current: Layer | undefined;
  let topic = topics.find((t) => t.id === params.get("topic")) as Topic | undefined;
  const key =
    params.get("gate") === "east"
      ? "gate"
      : params.get("gate") || params.get("place") || params.get("scene") || params.get("sheet");
  let plaqueView =
    !topic && (key === clockPlaquePlace || (!params.has("angle") && isClockPlaqueSearch(key)));
  let selected = locate(topic?.place ?? (plaqueView ? "passage" : key));
  let angle = topic ? 0 : plaqueView ? 1 : angleIndex(params.get("angle"));
  // Old campus links could open a gate or a topic directly in colour.
  const underscore = location.pathname === "/sky_view";
  const legacy = !underscore && location.pathname !== "/sky-view";
  let explicitMode = params.has("mode");
  let model: Model =
    params.get("mode") === "sandbox" ||
    params.get("mode") === "sandsandbox" ||
    (legacy && !explicitMode && (topic || (params.has("gate") && selected?.category === "校门")))
      ? "sandbox"
      : "white";
  let desired = model,
    serial = 0,
    flash = 0,
    requested = 0;
  let measure = true,
    shadows = true,
    disposed = false,
    ready = false;
  const view = params.get("view");
  const arrive =
    !legacy &&
    params.get("district") !== "1" &&
    (view === "arrival" || (!view && !params.has("pose")));
  let preset: Preset | undefined = selected
    ? undefined
    : arrive
      ? "arrival"
      : view === "plan"
        ? "plan"
        : "overview";
  const startView: Preset = legacy ? "overview" : "arrival";
  let transition: { from: Pose; to: Pose; start: number; auto?: Preset } | undefined;
  let retry: (() => void) | undefined;
  const status = el("status"),
    guide = el<HTMLDialogElement>("guide");
  let district =
    params.get("view") === "district" ||
    selected?.area === "周边街区" ||
    params.get("district") === "1";
  // Arrival includes nearby streets, with campus search, relief and framing.
  // District mode is still the separate two-ring map and neighborhood index.
  const atGate = () => !legacy && selected?.place.id === "gate" && !topic;
  const showStudents = () => preset === "arrival" || atGate();
  const surroundings = () => district || showStudents();
  lensState.setDistrict(surroundings());
  const initialPose = readPose(params.get("pose"), surroundings());
  let manual = !!initialPose;
  const flags = ["trees", "perimeter", "labels"] as const;
  for (const id of flags)
    pressed(
      id,
      params.get(id) !== "0" &&
        (id !== "labels" || params.has(id) || model === "sandbox" || surroundings()),
    );
  let labelsSet = params.has("labels");
  const initial = prepare(model);
  function cameraTarget(): Pose {
    // A slight view south of the gate axis clears the apartment block across
    // Shuxiang Road. Keep the two alternate angles and legacy links intact.
    if (atGate() && angle === 0) return { x: 151, y: 5, z: -34, yaw: 1.2, pitch: 0.54, span: 47 };
    if (selected) return viewpoint(selected, angle, topic);
    return preset === "arrival" ? lensState.arrival() : lensState.fit(preset === "plan");
  }
  const map = legacy
    ? undefined
    : skyControls(lensState, {
        redraw: wake,
        change: gesture,
        commit() {
          finish();
          wake(true);
        },
        reset() {
          if (selected) focus();
          else home(startView);
        },
        relief: () => void openRelief(),
      });
  let reliefRequest = 0;
  let retryRelief: (() => void) | undefined;
  function cancelRelief() {
    reliefRequest++;
    if (retryRelief && retry === retryRelief) inform();
    retryRelief = undefined;
  }
  async function openRelief(layer?: "floors") {
    cancelRelief();
    const request = reliefRequest;
    const building = selected;
    const activeRequest = () =>
      request === reliefRequest &&
      !disposed &&
      (!layer || (building && selected === building && !topic));
    try {
      const { showTerrain } = await import("./relief");
      if (!activeRequest()) return;
      showTerrain(
        selected,
        district,
        lensState.pose,
        (pose) => {
          if (!district) setDistrict(true);
          selected = topic = preset = undefined;
          angle = 0;
          manual = true;
          state();
          lensState.resize();
          to(pose, undefined, true);
          sync();
        },
        layer,
      );
    } catch {
      if (!activeRequest()) return;
      retryRelief = () => void openRelief(layer);
      inform(layer ? "楼层资料未能载入，请重试" : "高程资料未能载入，请重试", retryRelief);
    }
  }

  function wake(remeasure = false) {
    measure ||= remeasure;
    if (ready && !disposed && !requested && !document.hidden && current)
      requested = requestAnimationFrame(draw);
  }
  function refresh() {
    shadows = true;
    wake();
  }
  function prepare(name: Model) {
    let job = models.get(name);
    if (!job) {
      job = loadLayer(name, renderer, lensState.view, compact, refresh).catch((error) => {
        models.delete(name);
        throw error;
      });
      models.set(name, job);
    }
    return job;
  }
  function inform(text = "", onRetry?: () => void, lasting = false) {
    clearTimeout(flash);
    retry = onRetry;
    status.hidden = !text;
    status.querySelector("span")!.textContent = text;
    button("retry").hidden = !retry;
    if (text && !onRetry && !lasting) flash = window.setTimeout(() => inform(), 2500);
    wake(true);
  }
  button("retry").onclick = () => retry?.();

  function url(share = false) {
    const u = new URL(
      legacy && !share ? "/campus" : underscore ? "/sky_view" : "/sky-view",
      location.origin,
    );
    if (!share)
      for (const key of ["prefetch", "no-prefetch"]) {
        const value = params.get(key);
        if (value !== null) u.searchParams.set(key, value);
      }
    const query = u.searchParams;
    for (const [name, value] of new URLSearchParams(editionQuery)) query.set(name, value);
    if (model === "sandbox")
      query.set("mode", underscore && params.get("mode") !== "sandbox" ? "sandsandbox" : "sandbox");
    if (district) {
      if (preset === "plan") query.set("district", "1");
      else if (selected?.area !== "周边街区") query.set("view", "district");
    }
    if (preset === "arrival" && (share || manual)) query.set("view", "arrival");
    if (!legacy && !district && preset === "overview" && !manual) query.set("view", "overview");
    if (topic) query.set("topic", topic.id);
    else if (selected) {
      if (selected.category === "校门")
        query.set("gate", selected.place.id === "gate" ? "east" : "south");
      else query.set("place", plaqueView ? clockPlaquePlace : selected.place.id);
      if (angle && !plaqueView) query.set("angle", String(angle + 1));
    } else if (preset === "plan") query.set("view", "plan");
    if (model === "white") {
      if (share || (!legacy && explicitMode)) query.set("mode", "whitebox");
      else if (legacy && (topic || selected?.category === "校门")) query.set("mode", "white");
    }
    if (share || manual) query.set("pose", serialize(lensState.pose));
    for (const id of flags) {
      const defaultOn = id !== "labels" || model === "sandbox" || surroundings();
      if (active(id) !== defaultOn) query.set(id, active(id) ? "1" : "0");
    }
    if (mount.classList.contains("clean")) query.set("clean", "");
    return u;
  }
  function sync() {
    if (!ready) return;
    const u = url();
    if (location.href !== u.href) history.replaceState(null, "", u);
  }
  function state() {
    targetPin.close();
    pressed("overview", preset === "overview" && !manual && !district);
    pressed("district", district);
    mount.dataset.district = String(district);
    mount.dataset.view = selected
      ? "detail"
      : district && preset !== "plan"
        ? "district"
        : (preset ?? "custom");
    const browse = button("browse");
    const caption = district ? "周边地点" : campusCount + " 处地点";
    if (browse.getAttribute("aria-label") !== caption) {
      browse.setAttribute("aria-label", caption);
      browse.innerHTML = icon("search") + caption;
    }
    pressed("plan", preset === "plan" && !manual);
    pressed("lake", selected?.place.id === "lake" && !topic);
    pressed("white", desired === "white");
    pressed("color", desired === "sandbox");
    el("perimeter").hidden = model !== "sandbox";
    document.title = title(model) + " · 长沙市明德中学";
    el("count").textContent =
      model === "white"
        ? buildings.length + " 个建筑轮廓 · " + gates.length + " 处校门"
        : catalog.length + " 项索引 · " + catalog.length * 3 + " 个取景机位";
    el("tip").textContent =
      model === "white" ? "点选建筑查看轮廓来源和估算高度" : "选择标注，切换机位或进入地面漫游";
    if (district) {
      el("count").textContent = "周边两个街区 · " + streets.length + " 条街道";
      el("tip").textContent = "可搜索小区、楼栋和超市，选点进入漫游";
    }
    if (preset === "arrival") {
      el("count").textContent = "书香路东门 · 校园与周边";
      el("tip").textContent = "从东门越过东广场，望向乐诚堂钟楼";
    }
    el("summary").hidden = !!selected;
    card.hidden = !selected;
    mount.classList.toggle("focused", !!selected);
    mount.dataset.model = model;
    select("places").value = !topic && selected?.height ? selected.place.id : "";
    select("topics").value = topic?.id || "";
    const l = selected;
    if (!l) {
      pick.select();
      return;
    }
    pick.select(topic || l.alternate ? undefined : l);
    const gate = l.category === "校门" && !topic;
    el("name").textContent = topic?.name ?? l.place.name;
    const outsideDining = revisedGround && l.place.id === "staff-dining";
    const inside =
      l.category === "室内" ||
      (!outsideDining &&
        ["birthday", "nutrition", "staff-dining", "student-dining"].includes(l.place.id));
    const closeUp =
      !topic &&
      (inside ||
        l.detail ||
        ["academicians", "chuci", "taibai", "book", "poem", "lakeside-steps", "passage"].includes(
          l.place.id,
        ));
    const kind = topic
      ? "专题定位"
      : outsideDining
        ? "楼外定位"
        : inside
          ? "室内 · 进入漫游可看内景"
          : l.detail
            ? "近景"
            : l.category;
    el("areaTitle").textContent = l.area + " · " + kind;
    el("note").textContent = atGate()
      ? "从书香路穿过东门，沿东广场望向乐诚堂钟楼。" +
        (reduced.matches ? "" : "点「聚焦」可重看学生入校。")
      : (topic?.description ?? l.place.note);
    const source = el("source");
    source.replaceChildren();
    source.hidden = !l.osm || !!topic;
    if (!source.hidden) {
      const a = document.createElement("a");
      a.href = "https://www.openstreetmap.org/way/" + l.osm;
      a.target = "_blank";
      a.rel = "noreferrer";
      a.textContent = "OSM " + l.osm + " ↗";
      source.append(
        a,
        l.height
          ? " · 白模高度约 " + l.height + " m"
          : " · " + (gate ? "门楼为估算" : l.area === "周边街区" ? "校外楼高为估算" : "地图轮廓"),
      );
    }
    el("angles").hidden = !!topic;
    select("gateAngle").hidden = !gate;
    select("gateAngle").value = String(angle);
    el("previous").setAttribute("aria-label", gate ? "上一处校门" : "上一机位");
    el("next").setAttribute("aria-label", gate ? "下一处校门" : "下一机位");
    el("angle").textContent = gate
      ? "校门 " + (gates.indexOf(l) + 1) + " / " + gates.length
      : "机位 " + (angle + 1) + " / " + l.viewpoints.length;
    el("sheet").hidden = !l.place.sheet || !!topic;
    el("elevations").hidden = !!topic || !fronts.has(l.place.id);
    el("building-guide").hidden = !!topic || !buildings.includes(l);
    const teaching = !topic && ["clock", "garden"].includes(l.place.id);
    el("classroom").hidden = el("gallery").hidden = !teaching;
    const dining = !topic && l.place.id === "dining";
    el("studentDining").hidden = !dining;
    el("staffDining").hidden = revisedGround ? !!topic || l.place.id !== "international" : !dining;
    el("westDining").hidden = !dining || !revisedGround;
    el("focus").hidden = dining;
    const hall = el<HTMLAnchorElement>("hallDoor");
    const id = l.place.id;
    const entrances: Record<string, [string, string]> = {
      lake: ["lake-walk", "过桥进亭"],
      chengde: ["lake-ramp", "湖畔坡道"],
      library: ["hall-library", "门厅"],
      sizhen: ["hall-sizhen", "展廊"],
      playground: ["bars&view=first", "单双杠"],
      "hall-sizhen": ["shuren&view=first", "模拟门廊"],
      arts: ["hall-arts", "入口"],
      gym: ["hall-gym", "北阶"],
      podium: ["hall-rostrum", beforeStand ? "走到树带" : "上看台"],
      staff: ["hall-faculty", "门厅"],
      dorm: ["hall-dorm-north", "北楼"],
    };
    const door = topic ? undefined : entrances[id];
    const plaqueDoor = !topic && id === "passage" && !plaqueView;
    hall.hidden = !door && !plaqueDoor;
    if (plaqueDoor) {
      hall.href = clockPlaqueWalkHref;
      hall.textContent = edition ? clockPlaqueLabel(edition) : "从前坪看主拱";
    } else if (door) {
      hall.href = "/?place=" + door[0] + editionQuery;
      hall.textContent = door[1];
    }
    el("middleDorm").hidden = el("southDorm").hidden = !!topic || id !== "dorm";
    const enter = el<HTMLAnchorElement>("enter");
    const enterLabel =
      plaqueView && edition
        ? clockPlaqueLabel(edition)
        : gate
          ? "从此门漫游"
          : outsideDining
            ? "到楼外步道"
            : "进入漫游";
    enter.innerHTML = enterLabel + " " + icon("arrow");
    if (plaqueView) {
      enter.href = clockPlaqueWalkHref;
      return;
    }
    const link = new URL("/", location.origin);
    if (gate) link.searchParams.set("gate", l.place.id === "gate" ? "east" : "south");
    else link.searchParams.set("place", l.place.id);
    // A numbered interior can share a legacy doorway URL. Request the
    // selected interior angle explicitly instead of falling back outside.
    if (angle || (l.no && l.no >= 30)) link.searchParams.set("angle", String(angle + 1));
    if (closeUp) link.searchParams.set("view", "first");
    for (const [name, value] of new URLSearchParams(editionQuery))
      link.searchParams.set(name, value);
    enter.href = link.href;
  }
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        compact ? 1.5 : 1.8,
        Math.sqrt((compact ? 1700000 : 3250000) / (w * h)),
      ),
    );
    renderer.setSize(w, h, false);
    lensState.resize();
    mount.style.setProperty("--cardHeight", card.offsetHeight + "px");
    measure = true;
  }
  function layout() {
    const bar = el("scale");
    const pixels = lensState.pixels();
    const max = (canvas.clientWidth > 700 ? 108 : 68) / pixels;
    const unit = 10 ** Math.floor(Math.log10(max));
    const metres = unit * (max >= unit * 5 ? 5 : max >= unit * 2 ? 2 : 1);
    const label = Number(metres.toPrecision(3)) + " m";
    if (bar.textContent !== label) bar.textContent = label;
    bar.style.width = pixels * metres + "px";
    el("north").style.setProperty("--north", lensState.bearing() + "rad");
  }
  let walkingSince = 0;
  async function addStudents(layer: Layer, name: Model) {
    if (!showStudents() || layer.entry) return;
    try {
      const { entry } = await import("./entry");
      if (!layer.entry && showStudents()) {
        layer.entry = entry(layer.slab, name === "white");
        layer.scene.add(layer.entry.root);
        wake();
      }
    } catch {
      // A missing scale reference must not prevent browsing the school.
      if (current === layer && showStudents())
        inform("入校人物未能载入", () => void addStudents(layer, name));
    }
  }
  function paint() {
    if (!current) return;
    if (measure) {
      pins.measure();
      measure = false;
    }
    lensState.update();
    targetPin.update();
    layout();
    map?.(district, current.streets?.streetMap);
    current.trees.forEach((n) => (n.visible = active("trees")));
    if (current.roadside) current.roadside.visible = !!current.streets && surroundings();
    if (current.walls) current.walls.visible = active("perimeter");
    if (shadows) {
      renderer.shadowMap.needsUpdate = true;
      shadows = false;
    }
    if (current.streets) {
      current.streets.root.visible = surroundings();
      current.streets.vegetation.visible = active("trees");
    }
    if (current.entry) {
      current.entry.root.visible = showStudents() && !!current.streets;
      if (current.entry.root.visible) {
        const elapsed =
          atGate() && walkingSince && !reduced.matches
            ? Math.min(current.entry.duration, (performance.now() - walkingSince) / 1000)
            : 0;
        current.entry.pose(elapsed);
        if (elapsed > 0 && elapsed < current.entry.duration) wake();
      }
    }
    // The street may paint before the optional arrival figures have arrived.
    canvas.dataset.students = current.entry?.root.visible
      ? "visible"
      : showStudents()
        ? "pending"
        : "off";
    canvas.dataset.district = surroundings() ? (current.streets ? "ready" : "loading") : "off";
    renderer.render(current.scene, lensState.view);
    pins.draw(
      active("labels") && !mount.classList.contains("clean"),
      selected,
      surroundings(),
      preset === "arrival",
      angle,
    );
    canvas.dataset.mode = "bird";
    canvas.dataset.model = model;
    canvas.dataset.place = selected?.place.id ?? "";
    canvas.dataset.pose = serialize(lensState.pose);
    canvas.dataset.zones = Array.from(current.ready ?? []).join(",");
  }
  function draw(now: number) {
    requested = 0;
    if (document.hidden || disposed || !current) return;
    if (transition) {
      const { from, to, start, auto } = transition;
      const t = T.MathUtils.clamp((now - start) / 340, 0, 1);
      if (t === 1) {
        lensState.apply(to, auto);
        transition = undefined;
      } else {
        const delta = to.yaw - from.yaw;
        const progress = t * t * (3 - 2 * t);
        const mix = (a: number, b: number) => a + (b - a) * progress;
        lensState.apply({
          x: mix(from.x, to.x),
          y: mix(from.y, to.y),
          z: mix(from.z, to.z),
          yaw: from.yaw + Math.atan2(Math.sin(delta), Math.cos(delta)) * progress,
          pitch: mix(from.pitch, to.pitch),
          span: Math.exp(mix(Math.log(from.span), Math.log(to.span))),
        });
        wake();
      }
    }
    paint();
  }
  function to(p: Pose, auto?: Preset, instant = false) {
    transition = undefined;
    if (instant || reduced.matches || !ready) lensState.apply(p, auto);
    else transition = { from: { ...lensState.pose }, to: p, start: performance.now(), auto };
    wake(true);
  }
  let regionJob: Promise<void> | undefined;
  let regionFailure = false;
  function loadDistrict() {
    if (!surroundings() || !current || current.streets || regionJob) return;
    const layer = current;
    regionFailure = false;
    if (retry === loadDistrict) inform();
    const timer = setTimeout(() => {
      if (current === layer && surroundings()) inform("正在载入周边街区…", undefined, true);
    }, 300);
    regionJob = import("../district/streets")
      .then(async ({ streets }) => {
        if (!surroundings() || layer !== current) return;
        const area = await streets(layer.slab, model === "white", compact);
        if (layer !== current || !surroundings()) return;
        layer.streets = area;
        layer.scene.add(layer.streets.root);
        if (!retry) inform();
        refresh();
      })
      .catch(() => {
        if (current === layer && surroundings()) {
          regionFailure = true;
          inform("街区未能载入，可重试或回到全校鸟瞰", loadDistrict);
        }
      })
      .finally(() => {
        clearTimeout(timer);
        regionJob = undefined;
        if (!regionFailure && layer !== current) loadDistrict();
      });
  }
  function setDistrict(value: boolean) {
    district = value;
    lensState.setDistrict(surroundings());
    if (!labelsSet) pressed("labels", model === "sandbox" || surroundings());
    if (!surroundings() && (regionJob || retry === loadDistrict)) inform();
    loadDistrict();
    shadows = true;
  }
  function focus() {
    cancelRelief();
    manual = false;
    walkingSince = atGate() ? performance.now() : 0;
    if (current) void addStudents(current, model);
    state();
    card.scrollTop = 0;
    lensState.resize();
    mount.style.setProperty("--cardHeight", card.offsetHeight + "px");
    to(cameraTarget(), preset);
    sync();
    refine();
  }
  function home(next: Preset = "overview", around = next === "plan" && district) {
    preset = next;
    selected = undefined;
    topic = undefined;
    angle = 0;
    setDistrict(around);
    focus();
  }
  function choose(l: Landmark, t?: Topic, startAngle: number | "plaque" = 0) {
    preset = undefined;
    selected = l;
    plaqueView = startAngle === "plaque";
    angle = startAngle === "plaque" ? 1 : startAngle;
    topic = t;
    setDistrict(l.area === "周边街区");
    focus();
  }
  function step(delta: number) {
    if (!selected || topic) return;
    if (selected.category === "校门")
      return choose(gates[(gates.indexOf(selected) + delta + gates.length) % gates.length]!);
    plaqueView = false;
    angle = (angle + delta + selected.viewpoints.length) % selected.viewpoints.length;
    focus();
  }
  function updateLayer() {
    if (!current) return;
    current.scene.add(pick.line);
    if (!labelsSet) pressed("labels", model === "sandbox" || surroundings());
    loadDistrict();
    state();
    lensState.resize();
    shadows = measure = true;
    wake(true);
  }
  let intent = 0;
  function refine() {
    const ticket = ++intent;
    if (retry === refine) inform();
    if (
      district ||
      !current ||
      model !== "sandbox" ||
      !current.refine ||
      current.ready?.has("north")
    )
      return;
    const requested =
      selected?.area === "湖畔" ||
      (lensState.pose.x > 62 && lensState.pose.z < -62 && lensState.pose.span < 230);
    if (!requested) {
      current.warm?.("north");
      return;
    }
    void current
      .refine("north")
      .then(() => {
        if (ticket === intent) refresh();
      })
      .catch(() => {
        if (ticket === intent && model === "sandbox")
          inform("湖区细节载入失败，仍可浏览沙盘", refine);
      });
  }
  async function switchModel(name: Model) {
    const ticket = ++serial;
    desired = name;
    state();
    inform();
    if (name === model) return;
    const timer = setTimeout(() => {
      if (ticket === serial) inform("正在载入" + title(name) + "…", undefined, true);
    }, 280);
    try {
      const next = await prepare(name);
      if (ticket !== serial) return;
      explicitMode = true;
      model = name;
      current = next;
      void addStudents(next, name);
      updateLayer();
      sync();
      inform();
      refine();
    } catch {
      if (ticket !== serial) return;
      desired = model;
      state();
      inform(title(name) + "未能载入，可继续操作当前模型", () => void switchModel(name));
    } finally {
      clearTimeout(timer);
    }
  }
  function clean(value: boolean) {
    targetPin.close();
    mount.classList.toggle("clean", value);
    button("show").hidden = !value;
    size();
    wake(true);
    sync();
  }
  function gesture() {
    if (transition) transition = undefined;
    if (!manual) {
      manual = true;
      pressed("plan", false);
      pressed("overview", false);
    }
    const { x, z, span } = lensState.pose;
    if (!surroundings() && (span > 680 || !onSite(x, z))) {
      setDistrict(true);
      state();
      wake(true);
    }
    wake();
  }
  function finish() {
    sync();
    refine();
  }
  function startPoint() {
    if (mount.classList.contains("clean")) return;
    settle();
    const { cx, cy } = lensState.center();
    targetPin.show(cx, cy, true);
  }
  el("pointHere").onclick = () => {
    if (legacy) el<HTMLDialogElement>("directory").close();
    startPoint();
  };
  function run(id: string) {
    if (id === "point") return targetPin.active() ? targetPin.close() : startPoint();
    if (id === "escape") {
      if (targetPin.active()) return targetPin.close();
      if (mount.classList.contains("clean")) return clean(false);
      if (selected || district || !legacy)
        home(selected && district ? "overview" : startView, !!selected && district);
      return;
    }
    if (id === "clean") return clean(!mount.classList.contains("clean"));
    if (!el(id)?.hidden) el(id)?.click();
  }
  el("show").onclick = () => clean(false);
  el("overview").onclick = () => home();
  el("close").onclick = () => home(district ? "overview" : startView, district);
  el("district").onclick = () => home("overview", true);
  el("plan").onclick = () => home("plan");
  el("lake").onclick = () => choose(locate("lake")!);
  el("north").onclick = () => {
    lensState.north();
    gesture();
    finish();
  };
  for (const [id, k] of [
    ["plus", 1.5],
    ["minus", 1 / 1.5],
  ] as const)
    el(id).onclick = () => {
      lensState.adjust(k);
      gesture();
      finish();
    };
  for (const id of flags)
    el(id).onclick = () => {
      if (id === "labels") labelsSet = true;
      pressed(id, !active(id));
      shadows ||= id !== "labels";
      wake(true);
      sync();
    };
  el("white").onclick = () => void switchModel("white");
  el("color").onclick = () => void switchModel("sandbox");
  select("gateAngle").onchange = () => {
    angle = Number(select("gateAngle").value);
    focus();
  };
  el("previous").onclick = () => step(-1);
  el("next").onclick = () => step(1);
  el("focus").onclick = focus;
  el("building-guide").onclick = () => void openRelief("floors");
  select("places").onchange = () => {
    const l = locate(select("places").value);
    if (l) choose(l);
    else home();
  };
  select("topics").onchange = () => {
    const t = topics.find((item) => item.id === select("topics").value);
    if (t) {
      choose(locate(t.place)!, t);
      if (legacy) void switchModel("sandbox");
    } else home();
  };
  const study = el<HTMLDialogElement>("study");
  let studyVersion = 0;
  let releaseStudy: (() => void) | undefined;
  study.onclose = () => {
    if (study.open) return;
    studyVersion++;
    releaseStudy?.();
    releaseStudy = undefined;
    el("study-body").replaceChildren();
  };
  async function studyBuilding(angle: string | null) {
    if (!selected || topic || !fronts.has(selected.place.id)) return;
    const item = selected;
    const ticket = ++studyVersion;
    releaseStudy?.();
    releaseStudy = undefined;
    const body = el("study-body");
    el("study-heading").textContent = item.place.name + " · 五视图";
    body.textContent = "正在准备模型投影…";
    if (!study.open) study.showModal();
    try {
      const [layer, viewer] = await Promise.all([prepare("sandbox"), import("./elevations")]);
      if (ticket !== studyVersion || !study.open) return;
      if (item.place.id === "chuci") await layer.refine?.("north");
      if (ticket !== studyVersion || !study.open) return;
      releaseStudy = viewer.showViews(renderer, layer.scene, item, compact, study, angle);
    } catch {
      if (ticket !== studyVersion || !study.open) return;
      const retry = document.createElement("button");
      retry.textContent = "未能绘制，点此重试";
      retry.onclick = () => void studyBuilding(angle);
      body.replaceChildren(retry);
    }
  }
  el("elevations").onclick = () => void studyBuilding(null);
  el("sheet").onclick = () => {
    if (selected) void showSheet(selected, true);
  };
  el("help").onclick = () => guide.showModal();
  el("hide-ui").onclick = () => {
    guide.close();
    clean(true);
  };
  directory(
    () => selected,
    (l, query) => {
      choose(l, undefined, l.no === 30 && isClockPlaqueSearch(query) ? "plaque" : 0);
      if (l.place.id === "chengde" && isChengdeReserveSearch(query)) {
        void openRelief("floors");
        return;
      }
      if (legacy && l.area !== "周边街区") void switchModel("sandbox");
    },
    () => district,
  );
  let hover = 0;
  input(canvas, el("markers"), lensState, {
    gesture,
    finish,
    command: run,
    nudge: targetPin.nudge,
    hover(x, y) {
      if (hover || transition) return;
      hover = requestAnimationFrame(() => {
        hover = 0;
        canvas.classList.toggle("selectable", !!pick.at(x, y));
      });
    },
    pick(x, y) {
      const hit = targetPin.active() ? undefined : pick.at(x, y);
      if (hit) choose(hit.landmark, undefined, hit.angle);
      else if (!mount.classList.contains("clean")) {
        transition = undefined;
        targetPin.show(x, y);
      }
    },
  });
  function settle() {
    if (transition) {
      lensState.apply(transition.to, transition.auto);
      transition = undefined;
    }
    paint();
  }
  el("share").onclick = async () => {
    settle();
    const target = url(true).href;
    try {
      await navigator.clipboard.writeText(target);
      inform("当前视角链接已复制");
    } catch {
      window.prompt("复制当前视角链接", target);
    }
  };
  el("capture").onclick = () => {
    const old = pick.line.visible;
    pick.line.visible = false;
    settle();
    const img = document.createElement("canvas");
    img.width = canvas.width;
    img.height = canvas.height;
    const ctx = img.getContext("2d")!;
    ctx.drawImage(canvas, 0, 0);
    pick.line.visible = old;
    wake();
    const k = Math.min(24, Math.max(12, Math.min(img.width, img.height) / 42));
    const name =
      topic?.name ??
      selected?.place.name ??
      (preset === "arrival"
        ? "书香路东门与周边"
        : district
          ? "周边街区"
          : preset === "plan"
            ? "垂直俯视"
            : "全校鸟瞰");
    const text = "长沙市明德中学 · " + name;
    ctx.fillStyle = "#fffdf5e8";
    ctx.fillRect(0, img.height - 3.4 * k, img.width, 3.4 * k);
    ctx.fillStyle = "#253e38";
    ctx.font = "bold " + k + "px system-ui";
    ctx.fillText(text, k, img.height - 1.91 * k);
    ctx.font = 0.72 * k + "px system-ui";
    ctx.fillText(
      title(model) + "   © OpenStreetMap contributors · ODbL",
      k,
      img.height - 0.72 * k,
      img.width - 2 * k,
    );
    img.toBlob((blob) => {
      if (!blob) {
        inform("保存失败，请重试");
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "明德中学-" + name + "-" + title(model) + ".png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    });
  };
  function resized() {
    size();
    if (!manual && ready) {
      transition = undefined;
      lensState.apply(cameraTarget(), preset);
    }
    wake(true);
  }
  new ResizeObserver(resized).observe(canvas);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) wake(true);
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) resized();
  });
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    disposed = true;
    inform("正在恢复图形显示…", undefined, true);
  });
  canvas.addEventListener("webglcontextrestored", () => {
    disposed = false;
    renderer.shadowMap.autoUpdate = false;
    inform();
    refresh();
  });
  state();
  if (params.has("clean")) clean(true);
  size();
  current = await initial;
  const initialStudents = addStudents(current, model);
  updateLayer();
  lensState.apply(initialPose ?? cameraTarget(), manual ? undefined : preset);
  // Group the campus and street layers on the first paint. Let the campus
  // remain usable if a street module stalls on an unreliable connection.
  if (showStudents()) {
    let timeout = 0;
    await Promise.race([
      Promise.all([initialStudents, regionJob]),
      new Promise<void>((done) => {
        timeout = window.setTimeout(done, 350);
      }),
    ]);
    clearTimeout(timeout);
  }
  paint();
  el("boot").remove();
  ready = true;
  if (atGate() && !reduced.matches) {
    walkingSince = performance.now();
    wake();
  }
  sync();
  performance.mark("mingde-campus-interactive");
  performance.mark("mingde-interactive");
  requestAnimationFrame(() => {
    refine();
    if (params.has("elevation")) void studyBuilding(params.get("elevation"));
    else if (selected?.place.sheet && params.has("sheet"))
      void showSheet(selected, params.get("source") !== "seedream");
  });
}
