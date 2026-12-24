import { startTelemetry } from "@libraries/telemetry";
import * as T from "three";
import { elevation, loadLand } from "./elevation";

import { sky, uniform } from "./surfaces";
import { stream } from "./stream";
import { getSaved, spawn } from "./places";
import { nearPlane, farPlane } from "./camera-depth";
import { SceneFrames } from "./scene-frames";
import { route, findPlace, type Place, type Point } from "./places";
import { byId, initUI, toast, closeSheet } from "./ui";

export type MapMode = "whitebox" | "sandbox";
export type Action = "resume" | "start" | "walk" | "fly" | "guide" | "race" | "shuttle";
export type World = {
  model: T.Group;
  camera: T.PerspectiveCamera;
  scene: T.Scene;
  canvas: HTMLCanvasElement;
  frames: SceneFrames;
  setTime: (dusk: boolean) => void;
  openMap: (mode: MapMode, place?: Place) => void;
  play: (action: Action, place?: Place) => void;
  route: () => { start: Point; via: Point[] } | undefined;
  photo: () => string;
  capture: () => void;
  layer: (trees: boolean, contours: boolean) => void;
};
initUI();

async function init() {
  const compact =
    matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 500;
  const renderer = new T.WebGLRenderer({ antialias: !compact });
  const canvas = renderer.domElement;
  canvas.ariaLabel = "南京大学苏州校区三维场景";
  document.body.prepend(canvas);
  const scene = new T.Scene();
  scene.background = new T.Color(0xe0efe9);
  scene.fog = new T.FogExp2(0xe0efe9, 0.000065);
  const camera = new T.PerspectiveCamera(44, 1, 1.9, farPlane);
  const sun = new T.DirectionalLight(0xfff1d9, 3.05),
    hemi = new T.HemisphereLight(0xfffef4, 0xc0cbdc, 1.58);
  scene.add(sun, hemi, sun.target);
  sun.position.set(-350, 600, 250);
  const model = new T.Group();
  model.name = "NJU-Suzhou · SpatiaOS 07";
  model.userData.elevation = elevation;
  const dome = sky();
  scene.add(model, dome);
  const frames = new SceneFrames(draw);
  // Three rebuilds its GPU objects on restore. The sleeping scene still
  // needs a new frame, even if the player never moves the camera again.
  const recovery = byId<HTMLElement>("recovery");
  byId("reload").onclick = () => location.reload();
  function graphicsLost(lost: boolean) {
    frames.setContextLost(lost);
    if (lost && document.pointerLockElement === canvas) document.exitPointerLock();
    recovery.hidden = !lost;
    byId("atlas").inert = byId("play").inert = lost;
    window.dispatchEvent(new Event(lost ? "nju-pause" : "nju-resume"));
  }
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    graphicsLost(true);
  });
  canvas.addEventListener("webglcontextrestored", () => graphicsLost(false));
  const campus = stream(model, frames.request, compact);
  let atlas: ReturnType<typeof import("./atlas").atlas> | undefined;
  let actor: ReturnType<Awaited<ReturnType<typeof import("./game").prepareGame>>> | undefined;
  let near = false,
    white = false,
    showTrees = true,
    action = 0;
  let currentMode: MapMode | "game" = "whitebox";
  function setTime(dusk: boolean) {
    uniform.dusk.value = Number(dusk);
    sun.color.set(dusk ? 0xfdb779 : 0xfff1d9);
    sun.position.set(dusk ? -430 : -350, dusk ? 170 : 600, dusk ? 390 : 250);
    hemi.color.set(dusk ? 0xffcbb0 : 0xfffef4);
    hemi.groundColor.set(dusk ? 0x70718c : 0xc0cbdc);
    frames.request();
  }
  const gameFactory = (cmd: Action) => import("./game").then((m) => m.prepareGame(cmd));
  let makeGame: ReturnType<typeof gameFactory> | undefined;
  let maps: Promise<typeof import("./atlas")> | undefined;
  async function prepare(next: MapMode | "game", cmd: Action, place?: Place) {
    const playing = next === "game";
    const saved = playing && (cmd === "resume" || cmd === "guide") ? getSaved() : undefined;
    const where =
      cmd === "walk" && place
        ? (place.landing ?? place)
        : cmd === "fly" && place
          ? { x: place.x, z: Math.min(600, place.z + 85) }
          : (saved ?? spawn);
    const low = playing && cmd !== "fly" && saved?.mode !== "fly";
    const engine = playing ? (makeGame ??= gameFactory(cmd)) : (maps ??= import("./atlas"));
    await Promise.all([engine, loadLand(), campus.prepare(next, where, low)]);
  }
  function request() {
    const r = route(new URL(location.href));
    const place = findPlace(r.place);
    const next: MapMode | "game" = r.map ? (r.color ? "sandbox" : "whitebox") : "game";
    return [next, place, place ? "walk" : "resume"] as const;
  }
  let width = 0,
    height = 0,
    density = 0,
    sizeChanged = true,
    full = false;

  function draw() {
    if (document.body.dataset.busy) return;
    const motion = !full && frames.moving;
    const ratio = Math.min(
      density,
      compact ? 1.55 : 1.7,
      Math.sqrt(
        (motion ? (compact ? 490000 : 1070000) : compact ? 1350000 : 3100000) / (width * height),
      ),
    );
    // CSS fits the canvas to the viewport. Allocate only the final pixel
    // budget when a visible frame needs it, even during a resize burst.
    if (sizeChanged || renderer.getPixelRatio() !== ratio) {
      sizeChanged = false;
      renderer.setDrawingBufferSize(width, height, ratio);
    }
    campus.update(currentMode, camera, atlas?.target, showTrees, !!atlas?.touring);
    camera.near =
      near || atlas?.touring
        ? 0.09
        : nearPlane(
            Math.max(0, camera.position.y - elevation(camera.position.x, camera.position.z)),
          );
    camera.far = Math.max(farPlane, camera.position.length() + 2750);
    camera.updateProjectionMatrix();
    dome.visible = !white;
    dome.position.copy(camera.position);
    renderer.render(scene, camera);
    if (near) actor?.afterFrame();
    else atlas?.afterFrame();
  }
  function resize() {
    if (width === innerWidth && height === innerHeight && density === devicePixelRatio) return;
    width = Math.max(1, innerWidth);
    height = Math.max(1, innerHeight);
    density = devicePixelRatio;
    sizeChanged = true;
    camera.aspect = width / height;
    if (!near) atlas?.resize();
    else actor?.resize();
    frames.request();
  }
  window.addEventListener("resize", resize);
  // Safari can finish hiding its toolbar after the orientation resize.
  // Equal viewport sizes return early, including during keyboard animation.
  window.visualViewport?.addEventListener("resize", resize);
  resize();
  function navigate(path: string) {
    const next = new URL(path, location.origin);
    if (new URLSearchParams(location.search).get("prefetch") === "0")
      next.searchParams.set("prefetch", "0");
    if (location.href !== next.href) history.pushState(null, "", next);
  }
  const world: World = {
    model,
    scene,
    camera,
    canvas,
    frames,
    setTime,
    openMap: (mode, place) => {
      navigate("/sky_view" + (mode === "sandbox" ? "?mode=sandbox" : ""));
      void transition(mode, place);
    },
    play: (what, place) => {
      navigate("/");
      void transition("game", place, what);
    },
    route: () => actor?.route(),
    capture: () => {
      full = true;
      try {
        frames.draw();
      } finally {
        full = false;
      }
    },
    photo: () => {
      world.capture();
      return canvas.toDataURL("image/jpeg", 0.93);
    },
    layer: (forest, contours) => {
      showTrees = forest;
      uniform.forest.value = Number(forest && !white);
      uniform.contour.value = Number(contours);
      frames.request();
    },
  };
  async function transition(next: MapMode | "game", place?: Place, cmd: Action = "resume") {
    const token = ++action;

    byId("toast").hidden = true;
    closeSheet();
    document.body.dataset.busy = "true";
    frames.cancel();
    if (near) actor?.stop();
    else atlas?.stop();

    white = next === "whitebox";
    near = next === "game";
    currentMode = next;
    uniform.white.value = Number(white);
    uniform.forest.value = white ? 0 : 1;
    showTrees = true;
    uniform.contour.value = 0;
    try {
      await prepare(next, cmd, place);
      if (token !== action) return;

      if (near) {
        const game = await makeGame!;
        if (token !== action) return;
        actor ??= game(world);
        byId("atlas").hidden = true;
        actor.enter(cmd, place);
        if (place && cmd === "walk") {
          // Consume the arrival once. A reload should resume subsequent travel.
          const url = new URL(location.href);
          for (const k of ["place", "building", "site"]) url.searchParams.delete(k);
          history.replaceState(null, "", url);
        }
      } else {
        const map = await maps!;
        if (token !== action) return;
        atlas ??= map.atlas(world);

        setTime(false);
        byId("play").hidden = true;
        atlas.enter(next as MapMode, place);
      }
      document.body.dataset.scene = next;
      document.title =
        "南京大学苏州校区 · " + (near ? "校园漫游" : white ? "建筑白模" : "全景沙盘");
      document.querySelector<HTMLLinkElement>("link[rel=canonical]")!.href =
        location.origin + (near ? "/" : "/sky_view" + (white ? "" : "?mode=sandbox"));
      delete document.body.dataset.busy;

      if (!frames.visible) window.dispatchEvent(new Event("nju-pause"));
      frames.draw();
      if (!document.body.dataset.ready) byId("opening").dispatchEvent(new Event("nju-loaded"));
      byId("opening").hidden = true;
      byId("retry").hidden = true;
      document.body.dataset.ready = "true";
      if (!performance.getEntriesByName("campus-ready").length) performance.mark("campus-ready");
      startTelemetry("world-suzhou-nju", ["/", "/campus", "/sky-view", "/sky_view"]);
      campus.start();
    } catch (e) {
      if (token === action) failed(e);
    }
  }
  const current = () => transition(...request());
  window.addEventListener("popstate", () => void current());
  await current();
  if (location.hostname === "127.0.0.1" && new URLSearchParams(location.search).has("audit"))
    Object.assign(window, { njuReview: { camera, scene, model, renderer, frames, uniform } });
}
function failed(error: unknown) {
  byId("opening").dispatchEvent(new Event("nju-loaded"));
  byId("opening").hidden = false;
  byId("retry").hidden = false;
  byId("loading").textContent = "校园加载失败，请检查网络与 WebGL 2 后重试";
  console.error(error);
}
init().catch(failed);
