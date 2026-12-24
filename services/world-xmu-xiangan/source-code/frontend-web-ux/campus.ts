import { assemble } from "./assembly";
import { plantCampus } from "./extension";
import { addCampusSwitch } from "@libraries/xmu-campus-switch";
import { startTelemetry } from "@libraries/telemetry";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { benches as seatLocations } from "./obstacles";
import { bronzeBase } from "./study-plaza";
import { modelBytes, campusTextures } from "./resources";
import { prefetch } from "./model-parts";
import { assetPaths } from "./model-bytes";
import { surveyModels } from "./landmark-models";
import { elevation } from "./elevation";
import { nearPlane, farPlane } from "./camera-depth";
import { SceneFrames } from "./scene-frames";
import { route, findPlace, type Place, type Point } from "./places";
import { byId, initUI, toast, closeSheet } from "./ui";

export type MapMode = "whitebox" | "sandbox";
export type Action = "resume" | "start" | "walk" | "fly" | "guide" | "race" | "shuttle" | "inside";
export type World = {
  model: T.Group;
  camera: T.PerspectiveCamera;
  scene: T.Scene;
  canvas: HTMLCanvasElement;
  frames: SceneFrames;
  setTime: (dusk: boolean) => void;
  setRoom: (scene?: T.Scene) => void;
  dome: () => Promise<T.Group>;
  openMap: (mode: MapMode, place?: Place) => void;
  play: (action: Action, place?: Place) => void;
  route: () => { start: Point; via: Point[] } | undefined;
  photo: () => string;
  layer: (trees: boolean, contours: boolean) => void;
};
initUI();
const onToggle = (open: boolean) => {
  if (open) document.exitPointerLock?.();
  window.dispatchEvent(new Event(open ? "xa-pause" : "xa-resume"));
};
addCampusSwitch(document.querySelector("#gameTools .row")!, "xiangan", { onToggle });
addCampusSwitch(byId("sandbox").parentElement!, "xiangan", {
  sandbox: () => byId("sandbox").getAttribute("aria-pressed") === "true",
  onToggle,
});
byId("retry").onclick = () => location.reload();

async function init() {
  const compact =
    matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 500;
  const renderer = new T.WebGLRenderer({ antialias: !compact });
  const canvas = renderer.domElement;
  canvas.ariaLabel = "厦门大学翔安校区三维场景";
  document.body.prepend(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio, compact ? 1.5 : 1.7));
  const scene = new T.Scene();
  scene.background = new T.Color(0xe0efe9);
  scene.fog = new T.FogExp2(0xe0efe9, 0.000065);
  const camera = new T.PerspectiveCamera(44, 1, 1.9, farPlane);
  const sun = new T.DirectionalLight(0xfff1d9, 3.05),
    hemi = new T.HemisphereLight(0xfffef4, 0xc0cbdc, 1.58);
  scene.add(sun, hemi, sun.target);
  const sunOffset = new T.Vector3(-350, 600, 250);
  renderer.shadowMap.type = T.PCFShadowMap;
  sun.castShadow = !compact;
  sun.shadow.mapSize.setScalar(2048);
  sun.shadow.normalBias = 0.32;
  sun.shadow.bias = -0.00065;
  renderer.shadowMap.enabled = !compact;
  renderer.shadowMap.autoUpdate = false;
  const frames = new SceneFrames(draw);
  const textures = campusTextures(compact);
  const gameFactory = (cmd: Action) => import("./game").then((m) => m.prepareGame(cmd));
  const colorModules = () => {
    textures.previewsForColor();
    return Promise.all([
      import("./materials"),
      import("./grove"),
      import("three/addons/objects/Sky.js"),
    ]);
  };
  let makeGame: ReturnType<typeof gameFactory> | undefined;
  let maps: Promise<typeof import("./atlas")> | undefined;
  let colors: ReturnType<typeof colorModules> | undefined;
  // The route is already known. Fetch its controls, appearance and preview
  // materials in parallel with the required mesh, including on a cold visit.
  function prepare(next: MapMode | "game", cmd: Action) {
    const controls =
      next === "game" ? (makeGame ??= gameFactory(cmd)) : (maps ??= import("./atlas"));
    return Promise.all([controls, next === "whitebox" ? undefined : (colors ??= colorModules())]);
  }
  function request() {
    const r = route(new URL(location.href));
    const place = findPlace(r.place);
    const next: MapMode | "game" = r.map ? (r.color ? "sandbox" : "whitebox") : "game";
    return [next, place, place ? "walk" : "resume"] as const;
  }
  const [entry, , command] = request();
  const [{ scene: model }] = await Promise.all([
    modelBytes("campus.glb").then((bytes) => new GLTFLoader().parseAsync(bytes, "")),
    prepare(entry, command),
  ]);
  model.traverse((object) => {
    if (object instanceof T.Mesh) {
      object.material.flatShading = !object.geometry.attributes.normal;
      object.castShadow = object.receiveShadow = true;
    }
  });
  const { stage, displayContours, joinery, trees, fixtures, windows, monument } =
    await assemble(model);
  let windowLoad: Promise<void> | undefined;
  scene.add(model, joinery, trees, fixtures);
  let terrainDetail: ReturnType<typeof import("./land-cover").forestFloor> | undefined;
  let landmarks: ReturnType<typeof import("./landmark-details").landmarkDetails> | undefined;
  let surveying: ReturnType<typeof import("./survey-buildings").surveyBuildings> | undefined;
  let mirror: ReturnType<typeof import("./lake-view").lakeView> | undefined;
  let landmarkLoad: Promise<void> | undefined,
    surveyLoad: Promise<void> | undefined,
    lakeLoad: Promise<void> | undefined;
  function loadSurvey() {
    return (surveyLoad ??= import("./survey-buildings").then((m) => {
      surveying = m.surveyBuildings(scene, model, refresh);
      refresh();
    }));
  }
  function refresh() {
    lightDirty = true;
    frames.request();
  }
  const original = new Map<T.Mesh, T.Mesh["material"]>();
  const clay = new Map<number, T.MeshStandardMaterial>();
  // Snapshot the source palette before finish() can replace materials.
  // Returning to the white model must never leave textured road sections.
  const palette = new Map<T.Mesh, number>();
  model.traverse((o) => {
    if (!(o instanceof T.Mesh) || !o.visible) return;
    const name = o.name,
      id = o.material.name;
    const grass =
      name === "CampusTerrain" || /bfd593|leafy_grass|679751|407b63|91b55b|347361/.test(id);
    const water = id === "51baba" || id === "65a9bd";
    const building =
      /^(Building|XA0[1246789]|XA1[0126]|Wenxuan|Kunluan|Xuewu|Huang|Zhou|Engineering|GateMarker|SouthAxisMemorial)/.test(
        name,
      );
    const color = water
      ? 0x80bfc7
      : grass
        ? 0x9fbda7
        : building
          ? 0xf4f4f0
          : /^(Roads|College|XA05|Ground|SouthAxis|Square|Lakeside)/.test(name)
            ? 0xdedbca
            : null;
    palette.set(o, color ?? o.material.color?.getHex() ?? 0xf4f4f0);
  });
  function whitebox(on: boolean) {
    if (!on) {
      for (const [mesh, material] of original) mesh.material = material;
      original.clear();
      return;
    }
    for (const [o, color] of palette) {
      original.set(o, o.material);
      if (!clay.has(color)) clay.set(color, new T.MeshStandardMaterial({ color, roughness: 1 }));
      o.material = clay.get(color);
    }
  }
  let facades: T.Group | undefined;
  let sky: import("three/addons/objects/Sky.js").Sky | undefined;
  let colored: Promise<void> | undefined, benches: Promise<void> | undefined;
  let white = false,
    near = false,
    showTrees = true,
    relief = false,
    dusk = false;
  let actor: ReturnType<Awaited<ReturnType<typeof gameFactory>>> | undefined;
  let atlas: ReturnType<typeof import("./atlas").atlas> | undefined;
  let action = 0,
    lightDirty = true;
  let south: T.Group | undefined, southLoad: Promise<void> | undefined;
  const middle = new T.Vector3(-210, 0, -380);
  function setTime(evening: boolean) {
    dusk = evening;
    if (evening) sunOffset.set(570, 142, -375);
    else sunOffset.set(-350, 600, 250);
    sun.color.set(evening ? 0xffac6d : 0xfff1d9);
    sun.intensity = evening ? 3.65 : 3.05;
    hemi.color.set(evening ? 0xffd7da : 0xfffef4);
    hemi.groundColor.set(evening ? 0x6d7395 : 0xc0cbdc);
    hemi.intensity = evening ? 1.12 : 1.58;
    scene.fog!.color.set(evening ? 0xe9b29d : 0xe0efe9);
    if (sky) {
      const u = sky.material.uniforms;
      u.sunPosition.value.copy(sunOffset).normalize();
      u.rayleigh.value = evening ? 3.5 : 2.4;
      u.turbidity.value = evening ? 8 : 3.5;
      u.cloudScale.value = 0.00046;
      u.cloudCoverage.value = 0.47;
      u.cloudDensity.value = 0.7;
    }
    const lamps = fixtures.getObjectByName("Gate_Lanterns") as T.Mesh<
      T.BufferGeometry,
      T.MeshStandardMaterial
    >;
    lamps.material.emissiveIntensity = evening ? 7 : 1;
    lightDirty = true;
    frames.request();
  }
  async function color() {
    const [{ finish, studyWindows }, { grove }, { Sky }] = await colors!;
    facades = studyWindows(model);
    scene.add(facades);
    grove(trees, model);
    plantCampus(trees);
    const bark = await finish(model, textures.loader);
    const { forestFloor } = await import("./land-cover");
    terrainDetail = forestFloor(model);
    trees.traverse((o) => {
      if (o.name !== "CampusBark" || !(o instanceof T.Mesh) || !bark) return;
      o.material = bark;
      const uv = o.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 3);
    });
    sky = new Sky();
    sky.scale.setScalar(2500);
    sky.material.fragmentShader = sky.material.fragmentShader.replace(
      "#include <tonemapping_fragment>",
      "gl_FragColor.rgb = 1.0 - exp(-gl_FragColor.rgb * 0.36);",
    );
    scene.add(sky);
    setTime(dusk);
  }
  async function furnishings() {
    const bench = (await new GLTFLoader().parseAsync(await modelBytes("bench.glb"), "")).scene;
    bench.traverse((part) => {
      if (!(part instanceof T.Mesh)) return;
      part.material = new T.MeshStandardMaterial({
        color: /seat|back/.test(part.name) ? 0x905637 : 0x484f51,
        roughness: 0.72,
      });
      part.castShadow = part.receiveShadow = true;
    });
    for (const { x, z, side } of seatLocations) {
      const seat = bench.clone();
      const hit = new T.Raycaster(
        new T.Vector3(x, elevation(x, z) + 4, z),
        new T.Vector3(0, -1, 0),
      ).intersectObject(model, true)[0];
      if (hit) {
        seat.position.copy(hit.point);
        seat.rotation.y = (-side * Math.PI) / 2;
        fixtures.add(seat);
      }
    }
    lightDirty = true;
    frames.request();
  }
  let bronze: T.Group | undefined, bronzeLoad: Promise<void> | undefined;
  const memorialBounds = new T.Sphere(bronzeBase.clone().add(new T.Vector3(0, 3.2, 0)), 4);
  const view = new T.Frustum(),
    projection = new T.Matrix4();
  async function loadBronze() {
    const result = await new GLTFLoader().parseAsync(await modelBytes("jiageng.glb"), "");
    bronze = result.scene;
    bronze.position.copy(bronzeBase);
    bronze.rotation.copy(monument.rotation);
    bronze.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true;
    });
    scene.add(bronze);
    lightDirty = true;
    frames.request();
  }
  let room: T.Scene | undefined;
  let warmDome = false;
  function draw() {
    if (document.body.dataset.busy) return;
    if (near && room) {
      camera.near = 0.05;
      camera.far = 200;
      camera.updateProjectionMatrix();
      renderer.render(room, camera);
      return;
    }
    const close = near || !!atlas?.close();
    const gate =
      !white &&
      close &&
      Math.abs(camera.position.x + 50) < 145 &&
      Math.abs(camera.position.z - 283) < 208;
    camera.near = near
      ? 0.085
      : nearPlane(camera.position.y - elevation(camera.position.x, camera.position.z));
    camera.far = Math.max(farPlane, camera.position.length() + 2700);
    camera.updateProjectionMatrix();
    const byStatue = !white && camera.position.distanceToSquared(bronzeBase) < 175 * 175;
    if (byStatue && !bronzeLoad) {
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(
        projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
      if (view.intersectsSphere(memorialBounds))
        bronzeLoad = loadBronze().catch(() => toast("铜像细节加载失败"));
    }
    if (bronze) {
      if (bronze.visible !== byStatue) lightDirty = true;
      bronze.visible = byStatue;
      monument.visible = !byStatue;
    }
    if (gate && !south)
      southLoad ??= import("./promenade")
        .then((module) => {
          south = module.promenade();
          fixtures.add(south);
          lightDirty = true;
          frames.request();
        })
        .catch(() => toast("南门花木加载失败"));
    if (south) south.visible = gate;
    if (!white && close) textures.detail(frames.request);
    if (gate) benches ??= furnishings().catch(() => toast("座椅模型未加载"));
    const radius = near ? 105 : 1500,
      center = near ? camera.position : middle;
    if (
      !compact &&
      (lightDirty ||
        sun.shadow.camera.right !== radius ||
        sun.target.position.distanceTo(center) > 38)
    ) {
      sun.target.position.copy(center);
      sun.position.copy(center).addScaledVector(sunOffset, near ? 1 : 3);
      Object.assign(sun.shadow.camera, {
        left: -radius,
        right: radius,
        top: radius,
        bottom: -radius,
        far: near ? 1250 : 4700,
      });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.bias = near ? -0.00006 : -0.00055;
      sun.shadow.normalBias = near ? 0.07 : 0.6;
      renderer.shadowMap.needsUpdate = true;
      lightDirty = false;
    } else if (compact) sun.position.copy(sunOffset);
    if (!white || relief) displayContours(relief && !near);
    if (white && !relief) atlas?.restoreLand();
    const focus = !near && close ? atlas?.selected() : undefined;
    const selection = focus?.key;
    const libraryStudy = !!document.body.dataset.atrium || (white && selection === "383086");
    const courtyardStudy = white && selection === "383091";
    const domeCandidate = !white && selection === "383086" && !libraryStudy;
    // Only warm the two dome pieces after explicit exterior textures settle.
    if (
      domeCandidate &&
      !warmDome &&
      document.body.dataset.detail === "ready" &&
      document.body.dataset.ready
    ) {
      warmDome = true;
      prefetch(
        assetPaths()[surveyModels[0]],
        () => !near && !white && atlas?.selected() === focus && !document.body.dataset.atrium,
      );
    } else if (!domeCandidate) warmDome = false;
    joinery.visible =
      !white &&
      close &&
      !libraryStudy &&
      Math.hypot(camera.position.x + 67, camera.position.z - 89) < 485;
    if (joinery.visible)
      windowLoad ??= windows()
        .then(frames.request)
        .catch(() => toast("图书馆窗组未加载"));
    if (facades) facades.visible = !white;
    trees.visible = !white && (near || showTrees);
    fixtures.visible = gate;
    if (sky) {
      sky.visible = !white;
      sky.position.copy(camera.position);
    }
    // Only nearby, visible buildings receive their close-up meshes. A second
    // pass when a download completes reconciles quick map and mode changes.
    const { x, y, z } = camera.position;
    const nearWater =
      !white && close && y < 44 && y > 13.65 && x > -270 && x < 365 && z < 28 && z > -495;
    if (nearWater)
      lakeLoad ??= import("./lake-view")
        .then(async ({ lakeView, timberMaterial }) => {
          if (renderer.extensions.has("EXT_color_buffer_float")) mirror = lakeView(model, sun);
          refresh();
          await timberMaterial(model, compact);
          refresh();
        })
        .catch(() => toast("湖面细节未加载"));
    mirror?.(nearWater);
    if ((libraryStudy || courtyardStudy) && !surveyLoad)
      loadSurvey().catch(() => toast("建筑白模细节未加载"));
    if (!white && close) {
      landmarkLoad ??= import("./landmark-details")
        .then((m) => {
          landmarks = m.landmarkDetails(scene);
          refresh();
        })
        .catch(() => toast("地标细节未加载"));
      terrainDetail?.(camera.position)
        .then((loaded) => {
          if (loaded) frames.request();
        })
        .catch(() => toast("林地纹理未加载"));
    }
    camera.updateMatrixWorld();
    stage(camera, refresh, !white && close);
    if (white) landmarks?.(camera, refresh, false);
    surveying?.update(libraryStudy, courtyardStudy, white);
    if (!white) landmarks?.(camera, refresh, close, focus, atlas?.framingScale());
    renderer.render(scene, camera);
    if (near) actor?.afterFrame();
    else atlas?.afterFrame();
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    if (!near) atlas?.resize();
    frames.request();
  }
  window.addEventListener("resize", resize);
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
    dome: async () => {
      await loadSurvey();
      return surveying!.dome();
    },
    setRoom: (next) => {
      room = next;
      refresh();
    },
    openMap: (mode, place) => {
      navigate("/sky_view" + (mode === "sandbox" ? "?mode=sandsandbox" : ""));
      void transition(mode, place);
    },
    play: (what, place) => {
      navigate("/");
      void transition("game", place, what);
    },
    route: () => actor?.route(),
    photo: () => {
      frames.draw();
      return canvas.toDataURL("image/jpeg", 0.93);
    },
    layer: (forest, contours) => {
      showTrees = forest;
      relief = contours;
      lightDirty = true;
      frames.request();
    },
  };
  async function transition(next: MapMode | "game", place?: Place, cmd: Action = "resume") {
    const token = ++action;
    textures.pause();
    byId("toast").hidden = true;
    closeSheet();
    document.body.dataset.busy = "true";
    frames.cancel();
    if (near) actor?.stop();
    else atlas?.stop();
    if (white) whitebox(false);
    displayContours(false);
    white = next === "whitebox";
    near = next === "game";
    relief = false;
    try {
      await prepare(next, cmd);
      if (token !== action) return;
      if (!white) await (colored ??= color());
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
        if (white) whitebox(true);
        setTime(false);
        byId("play").hidden = true;
        atlas.enter(next as MapMode, place);
      }
      document.body.dataset.scene = next;
      document.title =
        "厦门大学翔安校区 · " + (near ? "校园漫游" : white ? "建筑白模" : "全景沙盘");
      document.querySelector<HTMLLinkElement>("link[rel=canonical]")!.href =
        location.origin + (near ? "/" : "/sky_view" + (white ? "" : "?mode=sandsandbox"));
      delete document.body.dataset.busy;
      lightDirty = true;
      frames.draw();
      byId("opening").hidden = true;
      document.body.dataset.ready = "true";
      if (!performance.getEntriesByName("campus-ready").length) performance.mark("campus-ready");
      startTelemetry("world-xmu-xiangan", ["/", "/campus", "/sky-view", "/sky_view"]);
      if (!near && !white)
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (token === action) textures.prefetch();
          }),
        );
    } catch (e) {
      if (token === action) failed(e);
    }
  }
  const current = () => transition(...request());
  window.addEventListener("popstate", () => void current());
  await current();
  if (
    location.hostname === "127.0.0.1" &&
    new URLSearchParams(location.search).get("audit") === "1"
  ) {
    const { capture } = await import("./capture");
    if (!white) await textures.detail(frames.draw);
    Object.assign(window, {
      captureGrid: capture(renderer, scene, sky ?? new T.Group()),
      xaReview: { camera, scene, renderer, frames, sun, hemi },
    });
  }
}
function failed(error: unknown) {
  byId("opening").hidden = false;
  byId("retry").hidden = false;
  byId("loading").textContent = "校园加载失败，请检查网络与 WebGL 2 后重试";
  console.error(error);
}
init().catch(failed);
