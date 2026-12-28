import * as T from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { seriesOf } from "../../../../backend-service/characters";
import { loadSuit } from "./hero";
import { finishes } from "./mech-colors";
import { skinIndex, wearsArmor, type Wardrobe } from "./outfits";
import { paintAvatar } from "./roster-paint";

const turn = Math.PI * 2;
const spinDuration = 3_000;
const initialAngle = -0.27;
const flightFrame = {
  jet: { width: 1.5, height: 2.95, focus: [0, 0.99, 0] },
  mech: { width: 3.8, height: 3.42, focus: [0, 1.02, 0] },
  sword: { width: 3.95, height: 2.95, focus: [0.05, 0.95, 0.07] },
  fox: { width: 4.22, height: 4.18, focus: [-0.6, 1.83, -0.7] },
  night: { width: 5.85, height: 3.55, focus: [0, 1.33, -0.44] },
  sea: { width: 2.4, height: 2.65, focus: [0, 0.9, 0.1] },
} as const;

type Character = Wardrobe["character"];
type Flight = ReturnType<typeof import("./roster-flight").createFlight>;

function studioLight() {
  const image = document.createElement("canvas");
  image.width = 192;
  image.height = 96;
  const ctx = image.getContext("2d")!;
  const wall = ctx.createLinearGradient(0, 0, 0, 96);
  wall.addColorStop(0, "#b2c7e1");
  wall.addColorStop(0.42, "#879bb0");
  wall.addColorStop(0.58, "#4e5b6e");
  wall.addColorStop(1, "#313e55");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 192, 96);
  for (const [x, y, radius, color] of [
    [65, 36, 30, "#fff3e5"],
    [152, 28, 24, "#d5f6ff"],
  ] as const) {
    const box = ctx.createRadialGradient(x, y, radius * 0.23, x, y, radius);
    box.addColorStop(0, color);
    box.addColorStop(1, color + "00");
    ctx.fillStyle = box;
    ctx.fillRect(0, 0, 192, 96);
  }
  const texture = new T.CanvasTexture(image);
  texture.colorSpace = T.SRGBColorSpace;
  texture.mapping = T.EquirectangularReflectionMapping;
  return texture;
}

function floorShadow() {
  const image = document.createElement("canvas");
  image.width = image.height = 48;
  const ctx = image.getContext("2d")!;
  const ink = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
  ink.addColorStop(0, "#080f26aa");
  ink.addColorStop(0.5, "#080f264e");
  ink.addColorStop(1, "#080f2600");
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 48, 48);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.4, 1.1),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(image),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.visible = false;
  return shadow;
}

function showExhaust(model: T.Object3D, mech: boolean): Flight {
  const geometry = new T.CylinderGeometry(0.052, 0.007, 0.66, 10, 4, true);
  geometry.translate(0, -0.33, 0);
  const points = geometry.getAttribute("position");
  const colors = [];
  for (let i = 0; i < points.count; i++) {
    const strength = Math.max(0, 1 + points.getY(i) / 0.66);
    colors.push(1, 1, 1, strength ** 1.75);
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  const material = new T.MeshBasicMaterial({
    color: mech ? 0x97eaff : 0x69caff,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
  const plumes: T.Mesh[] = [];
  for (const side of ["L", "R"]) {
    const socket =
      model.getObjectByName(`${mech ? "Exhaust" : "Jet"}_${side}`) ??
      model.getObjectByName(`Jet_${side}`);
    if (!socket) continue;
    const plume = new T.Mesh(geometry, material);
    socket.add(plume);
    plumes.push(plume);
  }
  return {
    update(state, t, dt) {
      material.opacity = T.MathUtils.damp(
        material.opacity,
        state.flying && !state.closeCamera ? 0.82 : 0,
        9,
        dt,
      );
      for (const [i, plume] of plumes.entries())
        plume.scale.y = 0.86 + 0.14 * Math.sin(t * 25 + i * 1.4);
    },
    resetPose() {},
    dispose() {
      for (const plume of plumes) plume.removeFromParent();
      material.dispose();
      geometry.dispose();
    },
  };
}

function prepareRig(
  { scene: model, animations }: GLTF,
  character: Character,
  armor: boolean,
  factory?: typeof import("./ironman").ironMan,
) {
  // Each GLTF parse owns its geometry, materials and skeletons.
  const mech = character === "changfeng";
  const series = seriesOf[character];
  const surfaces = new Map<T.MeshStandardMaterial, T.Color>();
  const geometries = new Set<T.BufferGeometry>();
  const materials = new Set<T.Material>();
  const skeletons = new Set<T.Skeleton>();
  model.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    geometries.add(node.geometry);
    if (node instanceof T.SkinnedMesh) {
      skeletons.add(node.skeleton);
      node.frustumCulled = false;
    }
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      materials.add(material);
      if (mech && material instanceof T.MeshStandardMaterial && !surfaces.has(material))
        surfaces.set(material, material.color.clone());
    }
  });

  const body = new T.Group();
  // Keep the game's forward -Z inside the effect group. The outer turn
  // presents the model toward the studio camera on the world's +Z side.
  model.rotation.y = Math.PI;
  body.rotation.y = Math.PI;
  body.add(model);
  const mixer = new T.AnimationMixer(model);
  const clip = (name: string) => {
    const asset = animations.find((entry) => entry.name === name);
    return asset && mixer.clipAction(asset);
  };
  const idle = clip("Idle");
  const hover = clip("Hover");
  let motion: T.AnimationAction | undefined;
  let suit: import("./ironman").IronManRig | undefined;
  let plated = false;
  let flying = false;
  function showForm() {
    if (!suit) return;
    suit.reset();
    suit.clock.set(plated || flying, true);
    suit.step(
      {
        flying,
        falling: false,
        boosted: false,
        biking: false,
        speed: 0,
        firstPerson: false,
        closeCamera: false,
      },
      0,
    );
  }
  function pose(enabled: boolean, immediate = false) {
    flying = enabled;
    showForm();
    // The sea-board stance supplies its own motion once the optional effect loads.
    const next = (enabled && series !== "sea" && hover) || idle;
    if (!next || next === motion) return;
    if (immediate) mixer.stopAllAction();
    else motion?.fadeOut(0.24);
    next.reset();
    next.time = next.getClip().duration * 0.25;
    next.timeScale = enabled ? 0.68 : 0.53;
    if (!immediate) next.fadeIn(0.24);
    motion = next.play();
    mixer.update(0);
  }
  pose(false, true);
  body.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(model, true);
  const center = bounds.getCenter(new T.Vector3());
  const size = bounds.getSize(new T.Vector3());
  const origin = new T.Vector3(center.x, bounds.min.y, center.z);
  const head = model.getObjectByName("Head")?.getWorldPosition(new T.Vector3());
  const face = head?.sub(origin) ?? new T.Vector3(0, size.y * 0.765, 0);
  // Frame from the crown down so high hairpins and the mecha's antennae
  // both fit, leaving the lower toolbar over the costume, clear of the chin.
  const portraitHeight = mech
    ? Math.max(0.7, (size.y - face.y) * 1.14 + 0.19)
    : Math.max(0.48, size.y - face.y + 0.2);
  face.y = size.y - portraitHeight * 0.395;
  // Convert the centred model's world-space offset to the turned parent.
  model.position.add(new T.Vector3(origin.x, -origin.y, origin.z));

  // Compute the frame before adding the four thrusters and the particle pool.
  suit = factory?.(model, animations, true);
  function dye(look: Wardrobe) {
    if (suit) {
      plated = skinIndex(look) === 1;
      showForm();
      return;
    }
    if (!mech) {
      if (!armor) paintAvatar(model, look);
      return;
    }
    const colors = finishes[look.rewardFinish || look.mechSkin];
    for (const [material, original] of surfaces) {
      const key = material.name.slice(3);
      const tint = colors?.[key];
      if (tint === undefined) material.color.copy(original);
      else material.color.setHex(tint);
      if (key === "Ion" || key === "Core") material.emissive.copy(material.color);
    }
  }

  function dispose() {
    body.removeFromParent();
    suit?.dispose();
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
    for (const geometry of geometries) geometry.dispose();
    const textures = new Set<T.Texture>();
    for (const material of materials) {
      for (const property of Object.values(material)) {
        if (property instanceof T.Texture) textures.add(property);
      }
      material.dispose();
    }
    for (const texture of textures) {
      texture.dispose();
      if (typeof ImageBitmap !== "undefined" && texture.source.data instanceof ImageBitmap)
        texture.source.data.close();
    }
    for (const skeleton of skeletons) skeleton.dispose();
  }

  return {
    body,
    model,
    character,
    series,
    size,
    face,
    portraitHeight,
    dye,
    pose,
    suit,
    animate: (dt: number) => {
      suit?.reset();
      mixer.update(dt);
    },
    dispose,
  };
}

type Rig = ReturnType<typeof prepareRig>;
type Entry = { job: Promise<Rig>; rig?: Rig };

export function createPreview(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = T.NeutralToneMapping;
  const scene = new T.Scene();
  const environment = studioLight();
  scene.environment = environment;
  scene.environmentIntensity = 1.05;
  scene.add(new T.HemisphereLight(0xf4f7ff, 0xffe0ce, 1.9));
  const key = new T.DirectionalLight(0xfff0e1, 2.22);
  key.position.set(-4, 3.7, 5);
  const fill = new T.DirectionalLight(0xe7f4ff, 1.24);
  fill.position.set(3, -0.68, 4);
  const rim = new T.DirectionalLight(0xbdeaff, 3.2);
  rim.position.set(2, 4, -4);
  const shadow = floorShadow();
  const pivot = new T.Group();
  pivot.rotation.y = initialAngle;
  scene.add(key, fill, rim, shadow, pivot);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 25);

  const entries = new Map<string, Entry>();
  const pending = new Set<Promise<void>>();
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const oldTouchAction = canvas.style.touchAction;
  canvas.style.touchAction = "none";
  let active: Rig | undefined;
  let selectedKey: string | undefined;
  let disposed = false;
  let cancelShow: (() => void) | undefined;
  let aspect = 0;
  let zoom = 0;
  let frame: number | undefined;
  let lastFrame: number | undefined;
  let rotation: { start: number; angle: number } | undefined;
  const pointers = new Map<number, { x: number; y: number }>();
  let flightWeight = 0;
  let pendingFlight = 0;
  let effect: Flight | undefined;
  const flightState = {
    flying: false,
    falling: false,
    biking: false,
    firstPerson: false,
    closeCamera: false,
    speed: 0,
    boosted: false,
    player: { yaw: 0 },
  };

  function clearFlight() {
    pendingFlight++;
    effect?.dispose();
    effect = undefined;
  }

  function startFlight(rig: Rig) {
    if (effect || rig.suit) return;
    if (rig.series === "jet" || rig.series === "mech") {
      effect = showExhaust(rig.model, rig.series === "mech");
      return;
    }
    const ticket = ++pendingFlight;
    void import("./roster-flight")
      .then(({ createFlight }) => {
        if (ticket === pendingFlight && active === rig && flightState.flying && !disposed) {
          effect = createFlight(rig.body, rig.model, rig.character);
          request();
        }
      })
      .catch((error) => {
        if (ticket === pendingFlight) console.warn("试飞特效加载失败", error);
      });
  }

  function frameModel() {
    if (!active || !aspect) return;
    const { x, y, z } = active.size;
    const width = Math.hypot(x, z) * 1.11;
    const flight = flightFrame[active.series];
    const [flightX, flightY, flightZ] = flight.focus;
    const flightWidth = Math.max(flight.width, width + 2 * Math.hypot(flightX, flightZ));
    const fittedWidth = T.MathUtils.lerp(width, flightWidth, flightWeight);
    const fittedHeight = T.MathUtils.lerp(
      y * 1.25,
      Math.max(y * 1.25, flight.height),
      flightWeight,
    );
    const fullHeight = Math.max(fittedHeight, fittedWidth / aspect);
    const closeHeight = Math.max(active.portraitHeight, 0.42 / aspect);
    // Let a partial pinch enlarge the rider and deck together. A stronger
    // pinch or the portrait button can still move up to the face.
    const boardFlight = active.series === "sea" && flightWeight > 0;
    const portrait = boardFlight ? T.MathUtils.smoothstep(zoom, 0.42, 1) : zoom;
    const viewHeight = boardFlight
      ? Math.max(
          fittedWidth / aspect,
          fullHeight * (1 - 0.14 * T.MathUtils.smoothstep(zoom, 0, 0.42)),
        )
      : fullHeight;
    const height = T.MathUtils.lerp(viewHeight, closeHeight, portrait);
    const fullTarget = T.MathUtils.lerp(y * 0.49, flightY, flightWeight);
    const target = T.MathUtils.lerp(fullTarget, active.face.y + active.body.position.y, portrait);
    const targetX = T.MathUtils.lerp(flightX * flightWeight, active.face.x, portrait);
    const targetZ = T.MathUtils.lerp(flightZ * flightWeight, active.face.z, portrait);
    const angle = pivot.rotation.y;
    const aimX = targetX * Math.cos(angle) + targetZ * Math.sin(angle);
    const aimZ = targetZ * Math.cos(angle) - targetX * Math.sin(angle);
    camera.left = (-height * aspect) / 2;
    camera.right = (height * aspect) / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.position.set(aimX, target + T.MathUtils.lerp(0.62, 0.075, portrait), aimZ + 5.5);
    camera.lookAt(aimX, target, aimZ);
    camera.updateProjectionMatrix();
  }

  function canDraw() {
    return !disposed && aspect > 0 && !document.hidden && !renderer.getContext().isContextLost();
  }

  function stopFrame() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = lastFrame = undefined;
  }

  function request() {
    if (frame === undefined && active && canDraw()) frame = requestAnimationFrame(draw);
  }

  function draw(now: number) {
    frame = undefined;
    if (!active || !canDraw()) return;
    // Pace the single preview pass while the game owns the main frame budget.
    if (lastFrame !== undefined && now - lastFrame < 30) return request();
    const dt = lastFrame === undefined ? 0 : Math.min(0.067, (now - lastFrame) / 1000);
    lastFrame = now;
    if (rotation) {
      const elapsed = T.MathUtils.clamp((now - rotation.start) / spinDuration, 0, 1);
      pivot.rotation.y = rotation.angle + T.MathUtils.smoothstep(elapsed, 0, 1) * turn;
      if (elapsed === 1) {
        pivot.rotation.y = rotation.angle;
        rotation = undefined;
      }
    }
    const transitioning = flightState.flying || flightWeight > 0;
    if (!reduced.matches || transitioning) {
      effect?.resetPose();
      active.animate(dt);
    }
    if (transitioning) {
      const target = flightState.flying ? 1 : 0;
      flightWeight = T.MathUtils.damp(flightWeight, target, 8, dt);
      if (Math.abs(flightWeight - target) < 0.004) flightWeight = target;
      const drift = reduced.matches ? 0 : Math.sin(now * 0.0018) * 0.028;
      active.body.position.y = flightWeight * (0.19 + drift);
      flightState.closeCamera = zoom > 0.64;
      effect?.update(flightState, now / 1000, dt);
      if (!flightWeight && !flightState.flying) clearFlight();
    }
    active.suit?.step(flightState, dt);
    if (zoom || transitioning) frameModel();
    renderer.render(scene, camera);
    if (rotation || !reduced.matches || flightState.flying || flightWeight) request();
  }

  function resize() {
    if (disposed) return;
    const { clientWidth: width, clientHeight: height } = canvas;
    aspect = height ? width / height : 0;
    if (!aspect) return;
    const ratio = Math.min(devicePixelRatio, 1.5, 760 / Math.max(width, height));
    const pixelsX = Math.max(1, Math.round(width * ratio));
    const pixelsY = Math.max(1, Math.round(height * ratio));
    const changed = canvas.width !== pixelsX || canvas.height !== pixelsY;
    if (changed) renderer.setSize(pixelsX, pixelsY, false);
    frameModel();
    // Resizing clears WebGL's drawing buffer after the animation frame.
    // Repaint during this same layout pass, also for reduced-motion users.
    if (changed && active && canDraw()) renderer.render(scene, camera);
    else request();
  }

  const monitor = new ResizeObserver(resize);
  monitor.observe(canvas);
  resize();
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) stopFrame();
      else request();
    },
    options,
  );
  reduced.addEventListener("change", request, options);
  canvas.addEventListener("webglcontextlost", stopFrame, options);
  canvas.addEventListener("webglcontextrestored", request, options);

  function setZoom(value: number) {
    const next = T.MathUtils.clamp(value, 0, 1);
    if (next === zoom) return false;
    zoom = next;
    frameModel();
    request();
    return true;
  }

  canvas.addEventListener(
    "pointerdown",
    (event) => {
      if (!active || pointers.size >= 2 || event.button !== 0) return;
      rotation = undefined;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      canvas.setPointerCapture(event.pointerId);
    },
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (event) => {
      const origin = pointers.get(event.pointerId);
      if (!origin) return;
      const { clientX: x, clientY: y } = event;
      if (pointers.size === 1) {
        pivot.rotation.y = (pivot.rotation.y + (x - origin.x) * 0.013) % turn;
        request();
      } else {
        const second = [...pointers.values()].find((point) => point !== origin)!;
        const before = Math.hypot(origin.x - second.x, origin.y - second.y);
        const after = Math.hypot(x - second.x, y - second.y);
        if (before > 8 && after > 8) setZoom(zoom + 0.95 * Math.log(after / before));
      }
      origin.x = x;
      origin.y = y;
    },
    options,
  );
  function endDrag(event: PointerEvent) {
    pointers.delete(event.pointerId);
  }
  canvas.addEventListener("pointerup", endDrag, options);
  canvas.addEventListener("pointercancel", endDrag, options);
  canvas.addEventListener("lostpointercapture", endDrag, options);
  canvas.addEventListener(
    "wheel",
    (event) => {
      if (!active) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
      if (setZoom(zoom - event.deltaY * unit * 0.002) || event.ctrlKey) event.preventDefault();
    },
    { ...options, passive: false },
  );

  function load(look: Wardrobe, key: string, armor: boolean) {
    const entry: Entry = {
      job: Promise.all([
        loadSuit(armor, look.character, "full"),
        look.character === "ironman" ? import("./ironman") : undefined,
      ])
        .then(([asset, module]) => {
          const rig = prepareRig(asset, look.character, armor, module?.ironMan);
          if (disposed) rig.dispose();
          else {
            entry.rig = rig;
            trimCache();
          }
          return rig;
        })
        .catch((error) => {
          if (entries.get(key) === entry) entries.delete(key);
          throw error;
        }),
    };
    const finished = entry.job.then(
      () => {},
      () => {},
    );
    pending.add(finished);
    void finished.then(() => pending.delete(finished));
    return entry;
  }

  function trimCache() {
    // Keep at most three parsed outfits. The transfer layer and HTTP cache
    // still share model pieces with the game and with a reopened panel.
    const ready = [...entries].filter(([, entry]) => entry.rig);
    const idle = ready.filter(([key, entry]) => key !== selectedKey && entry.rig !== active);
    for (const [key, entry] of idle.slice(0, Math.max(0, ready.length - 3))) {
      entry.rig?.dispose();
      entries.delete(key);
    }
  }

  async function show(selected: Wardrobe) {
    if (disposed) return;
    cancelShow?.();
    let cancel!: () => void;
    const cancelled = new Promise<undefined>((resolve) => {
      cancel = () => resolve(undefined);
    });
    cancelShow = cancel;
    const look = { ...selected, styles: selected.styles && { ...selected.styles } };
    const armor = look.character === "lanyu" && wearsArmor(look.outfit);
    const key = armor ? "egret" : look.character;
    selectedKey = key;
    try {
      // A cancelled selection must settle immediately. Let shared transfers
      // finish for the cache, and avoid starting a queue of unwanted rigs.
      while (!entries.has(key) && pending.size >= 2) {
        await Promise.race([...pending, cancelled]);
        if (cancelShow !== cancel) return;
      }
      const entry = entries.get(key) ?? load(look, key, armor);
      entries.delete(key);
      entries.set(key, entry);
      const rig = entry.rig ?? (await Promise.race([entry.job, cancelled]));
      if (!rig || cancelShow !== cancel) return;
      rig.dye(look);
      if (active !== rig) {
        clearFlight();
        if (active) {
          active.pose(false, true);
          active.body.position.y = 0;
          active.body.removeFromParent();
        }
        active = rig;
        pivot.add(rig.body);
        rig.pose(flightState.flying, true);
        if (flightState.flying) startFlight(rig);
        shadow.visible = true;
        frameModel();
      }
      trimCache();
      request();
    } catch (error) {
      if (cancelShow === cancel) throw error;
    } finally {
      if (cancelShow === cancel) cancelShow = undefined;
    }
  }

  function spin() {
    if (!active || disposed || pointers.size) return;
    rotation = { start: performance.now(), angle: pivot.rotation.y };
    request();
  }

  function resetView(view: "face" | "full" = "full") {
    if (disposed) return;
    rotation = undefined;
    pivot.rotation.y = view === "face" ? 0.24 : initialAngle;
    setZoom(view === "face" ? 1 : 0);
    request();
  }

  function setFlying(enabled: boolean) {
    if (disposed || enabled === flightState.flying) return;
    flightState.flying = enabled;
    effect?.resetPose();
    active?.pose(enabled, reduced.matches);
    if (!enabled) {
      if (flightWeight) pendingFlight++;
      else clearFlight();
    } else if (active) startFlight(active);
    request();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelShow?.();
    cancelShow = undefined;
    listeners.abort();
    monitor.disconnect();
    stopFrame();
    clearFlight();
    for (const id of pointers.keys()) {
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    }
    pointers.clear();
    canvas.style.touchAction = oldTouchAction;
    for (const { rig } of entries.values()) rig?.dispose();
    entries.clear();
    active = undefined;
    environment.dispose();
    shadow.material.map!.dispose();
    shadow.material.dispose();
    shadow.geometry.dispose();
    renderer.setSize(1, 1, false);
    renderer.dispose();
  }

  return { show, spin, resetView, setFlying, dispose };
}
