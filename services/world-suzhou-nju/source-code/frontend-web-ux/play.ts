import {
  onStairs,
  roof,
  ground,
  clearance,
  terrainReady,
  loadNavigation,
  loadFloor,
} from "./elevation";
import { airspeed, climbRate, approachFrom, Descent, landingGround } from "./flight";
import { followHeight } from "./camera-depth";
import { walkTile } from "./regions";
import type { SceneFrames } from "./scene-frames";
import * as T from "three";
import {
  approach,
  eyeLevel,
  bearing,
  distance,
  getSaved,
  inside,
  modes as labels,
  saveKey as key,
  spawn,
  type Mode,
  type Place,
  type Point,
  type Pose,
} from "./places";
export type Motion = {
  pose: Pose;
  eye: number;
  pitch: number;
  heading: number;
  orbit: number;
  jump: number;
  speed: number;
  liftRate: number;
  step: number;
  steering: number;
  dt: number;
  time: number;
  grounded: boolean;
  boosted: boolean;
  passenger: boolean;
  glide?: Descent;
};
export type Interface = {
  frame: (motion: Motion) => boolean;
  action: (code: string) => void;
  aim: (pose: Pose, manual: boolean) => { target?: Point; cruise?: number } | undefined;
  alert: (text: string) => void;
  rate: () => 30 | 60;
  paused: (value: boolean) => void;
  passenger: () => boolean;
};
const bindings: Record<string, string> = {
  ArrowRight: "KeyD",
  ArrowLeft: "KeyA",
  ArrowUp: "KeyW",
  ArrowDown: "KeyS",
};
const directions = ["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight", "Space", "KeyQ"];
export function setupPlay(
  model: T.Object3D,
  camera: T.PerspectiveCamera,
  controls: { enabled?: boolean },
  canvas: HTMLCanvasElement,
  frames: SceneFrames,
  stop: () => void,
  focus: (n: number) => void,
  status: HTMLElement,
  ui?: Interface,
) {
  const base: (x: number, z: number) => number = model.userData.elevation ?? (() => 0);
  const panel = document.querySelector<HTMLElement>("#play")!;
  const meter = document.querySelector<HTMLElement>("#altimeter")!;
  const start = document.querySelector<HTMLButtonElement>("#start")!,
    resume = document.querySelector<HTMLButtonElement>("#resume")!;
  let arrived = false;
  const keys = new Set<string>(),
    pointers = new Map<number, string>();
  let drag: PointerEvent | null = null,
    stick: number | undefined,
    turnAxis = 0,
    pushAxis = 0,
    dragged = false;
  let p: Pose = { ...spawn },
    active = false,
    paused = false,
    dirty = false,
    needsDraw = false,
    altitude = 0,
    pitch = 0,
    heading = 0,
    orbit = 0,
    last = 0;
  let glide: Descent | undefined;
  let groundHeight: number | null = null,
    velocity = 0,
    jump = 0,
    vertical = 0;
  const rate = () => ui?.rate() ?? 60;
  function alert(text: string) {
    if (ui) ui.alert(text);
    else status.textContent = text;
  }
  function pressed(code: string) {
    if (keys.has(code)) return true;
    for (const v of pointers.values()) if (v === code) return true;
    return false;
  }
  function save() {
    if (!active || !dirty) return;
    lastSaved = performance.now();
    try {
      localStorage.setItem(key, JSON.stringify({ ...p, pitch }));
      if (resume.hidden) resume.hidden = false;
      dirty = false;
    } catch {
      alert("浏览器未允许保存位置");
    }
  }
  // Several quick presses can fit inside one presentation interval.
  const unsampled = new Map<string | number, number>();
  function wake(input?: string | number, at = 0) {
    if (!active || paused || !frames.visible) return;
    if (input !== undefined && !unsampled.has(input)) unsampled.set(input, at);
    if (frames.animating) return;
    last = performance.now();
    frames.animate(tick, rate());
  }
  // A short press can begin and end between two frames. Integrate just the
  // time it was held, through the normal collision and acceleration checks.
  // Leave presentation to the pending frame. Cancellation never moves us.
  function release(input: string | number, at: number) {
    const pressedAt = unsampled.get(input);
    if (pressedAt === undefined) return;
    unsampled.delete(input);
    // Both event timestamps can round to the same millisecond in Safari.
    if (active && !paused && frames.visible) tick(performance.now(), Math.max(1, at - pressedAt));
  }
  function redraw() {
    needsDraw = true;
    wake();
  }
  // A pending boundary is not a wall. Join the existing downloads and wake
  // once when both are ready. The new tick reads current input, so a release,
  // turn or trip to the background during the wait cannot replay a movement.
  const waiting = new Set<number>();
  // Turning or camera easing can tick every frame while a key is held
  // against one missing tile. Wait for fresh input or connectivity instead.
  const unavailable = new Map<number, "offline" | "failed">();
  window.addEventListener("online", () => {
    let retry = false;
    for (const [id, reason] of unavailable) {
      if (reason !== "offline") continue;
      unavailable.delete(id);
      retry = true;
    }
    // Reevaluate the current direction. Don't replay a released key,
    // cancelled gesture or the time spent waiting for the connection.
    if (
      retry &&
      active &&
      !paused &&
      (pressed("KeyW") || pressed("KeyS") || pushAxis || ui?.passenger())
    )
      redraw();
  });
  function waitForTerrain(id: number) {
    if (waiting.has(id) || unavailable.has(id)) return;
    waiting.add(id);
    void Promise.all([loadNavigation(id), loadFloor(id)])
      .then(() => {
        if (active) redraw();
      })
      .catch((error) => {
        if (!active || paused) return;
        const offline = !navigator.onLine && error instanceof TypeError;
        unavailable.set(id, offline ? "offline" : "failed");
        alert(offline ? "网络已断开，正在等待前方地形" : "前方地形加载失败，请再次移动重试");
      })
      .finally(() => waiting.delete(id));
  }
  function resetInput() {
    unavailable.clear();
    unsampled.clear();
    arrived = false;
    keys.clear();
    pointers.clear();
    drag = null;
    stick = undefined;
    turnAxis = pushAxis = velocity = 0;
    if (ui) document.getElementById("stick")!.style.transform = "";
    save();
  }
  function canLand(mode: Mode, x: number, z: number, h: number | null) {
    if (mode === "fly") return true;
    if ((mode === "car" || mode === "bike") && onStairs(x, z)) return false;
    return h != null;
  }
  function walkable(x: number, z: number) {
    return landingGround(x, z, ground, roof) !== null;
  }
  function read() {
    const s = getSaved();
    if (s && canLand(s.mode, s.x, s.z, s.mode === "fly" ? null : ground(s.x, s.z))) return s;
  }
  resume.hidden = !read();
  function exit() {
    if (!active) return;
    resetInput();
    active = false;
    paused = false;
    frames.cancel();
    panel.hidden = true;
    document.body.classList.remove("playing");
    if (document.pointerLockElement === canvas) document.exitPointerLock?.();
    camera.fov = 44;
  }
  function show() {
    document.body.dataset.mode = p.mode;
    if (glide) document.body.dataset.gliding = "true";
    else delete document.body.dataset.gliding;
    if (!ui) {
      status.textContent = labels[p.mode];
      panel.querySelector("#car")!.textContent = p.mode === "car" ? "下车 E" : "驾驶 E";
      panel.querySelector("#fly")!.textContent = glide
        ? "复飞 F"
        : p.mode === "fly"
          ? "开伞 F"
          : "飞行 F";
    } else ui.action("mode");
  }
  function change(mode: Mode) {
    if (jump > 0 || vertical > 0) {
      alert("请先落地");
      return;
    }
    const height = mode === "fly" ? null : ground(p.x, p.z);
    if (
      !canLand(mode, p.x, p.z, height) ||
      (p.mode === "fly" && mode !== "fly" && !walkable(p.x, p.z))
    ) {
      alert(mode === "walk" ? "这里无法降落，请移到空地" : "请先移到平坦的陆地上");
      return;
    }
    glide = undefined;
    delete p.gliding;
    groundHeight = height;
    velocity = 0;
    pitch = mode === "fly" ? -0.5 : 0;
    if (mode === "fly") p.height = 84;
    else delete p.height;
    p.mode = mode;
    // Start with a rear three-quarter view. Look around the stopped coupe
    // without changing its heading. Pull the camera in line as it rolls.
    orbit = mode === "car" ? -0.58 : 0;
    heading = p.yaw;
    dirty = true;
    show();
    save();
    redraw();
  }
  function deploy(restored = false) {
    const target = approachFrom(p, altitude, ground, roof);
    if (!target) {
      alert("附近没有安全落点，请飞到空地上方");
      return false;
    }
    glide = new Descent(p, target, altitude, ground, roof, restored ? p.gliding : undefined);
    p.gliding = { open: glide.open, sink: glide.sink };
    p.height = Math.max(eyeLevel, altitude - base(p.x, p.z));
    velocity = 0;
    heading = p.yaw;
    ui?.aim(p, true);
    if (glide.guiding) alert("正在滑翔至附近空地");
    if (!restored) {
      ui?.action("unfurl");
      dirty = true;
      show();
      save();
      redraw();
    }
    return true;
  }
  function relaunch() {
    glide = undefined;
    delete p.gliding;
    p.height = Math.min(220, Math.max(16, altitude - base(p.x, p.z) + 6));
    velocity = 0;
    dirty = true;
    show();
    save();
    redraw();
  }
  function leap() {
    if (p.mode !== "walk" || jump > 0 || vertical > 0) return;
    vertical = 5.9;
    ui?.action("jumped");
    redraw();
  }
  function command(id: string) {
    if (!active || paused) return;
    if (id === "map") {
      focus(0);
      return;
    }
    if (id === "jump") {
      leap();
      return;
    }
    if (id === "fly" || id === "bike" || id === "car") {
      if (ui?.passenger()) {
        alert("请先下观光车");
        return;
      }
      if (p.mode === "fly") {
        if (id !== "fly") alert("请先开伞降落");
        else if (glide) relaunch();
        else deploy();
        return;
      }
      change(p.mode === id ? "walk" : id);
      return;
    }
    ui?.action(id);
  }
  const eyeHeight = () => (p.mode === "car" ? 1.55 : p.mode === "bike" ? 1.68 : eyeLevel);
  function cameraHeight(h: number | null) {
    if (p.mode !== "fly") return (h ?? 0) + eyeHeight();
    const floor = base(p.x, p.z),
      height = p.height ?? 84;
    return Math.max(floor + height, roof(p.x, p.z) + 3.6);
  }
  function tick(now: number, heldMs?: number) {
    if (!active || paused) return;
    const dt = T.MathUtils.clamp((heldMs ?? now - last) / 1000, 0, 0.08);
    // The browser can deliver a frame timestamp from just before wake().
    // Preserve the impulse until time advances instead of landing at t=0.
    last = Math.max(last, now);
    if (dt > 0 && unsampled.size) unsampled.clear();
    const axis = (a: string, b: string) => Number(pressed(a)) - Number(pressed(b));
    const turn = axis("KeyD", "KeyA") || turnAxis;
    let throttle = axis("KeyW", "KeyS") || pushAxis;
    if (arrived) {
      if (throttle > 0) throttle = 0;
      else arrived = false;
    }
    if (glide) {
      glide.advance(p, dt, turn, throttle);
      altitude = glide.eye;
      if (p.gliding) {
        p.gliding.open = glide.open;
        p.gliding.sink = glide.sink;
      }
      p.height = Math.max(eyeLevel, altitude - base(p.x, p.z));
      heading = p.yaw;
      dirty = needsDraw = true;
      if (glide.landed) {
        change("walk");
        alert("已着陆");
      } else {
        frames.motion();
        present(now, dt, glide.moved, turn, false, heldMs);
        frames.animate(tick, rate());
      }
      return;
    }
    const liftInput = p.mode === "fly" ? axis("Space", "KeyQ") : 0;
    const level = p.height ?? 84;
    const lift = (level >= 220 && liftInput > 0) || (level <= 8 && liftInput < 0) ? 0 : liftInput;
    const boost = pressed("ShiftLeft") || pressed("ShiftRight");
    const running = boost || Math.abs(pushAxis) > 0.9;
    const assist = ui?.aim(p, !!turn || throttle < 0);
    let aligning = false;
    if (assist?.target && (throttle > 0 || assist.cruise)) {
      const angle = bearing(p, assist.target),
        delta = Math.atan2(Math.sin(angle - p.yaw), Math.cos(angle - p.yaw));
      p.yaw += T.MathUtils.clamp(delta, -dt * 3.4, dt * 3.4);
      if (Math.abs(delta) > 0.002) dirty = needsDraw = true;
      // Continue a turn even when the first-person camera has no avatar
      // animation. Wait for alignment before taking a tight corner.
      aligning = Math.abs(delta) > Math.max(0.08, dt * 3.4);
      heading = p.yaw;
      throttle = aligning ? 0 : 1;
    }
    const stride =
      p.mode === "walk"
        ? running
          ? 8
          : 5
        : p.mode === "bike"
          ? running
            ? 14
            : 10
          : p.mode === "car"
            ? 20
            : airspeed(boost);
    const brake = (p.mode === "car" || p.mode === "bike") && pressed("Space") && !ui?.passenger();
    // A newly woken frame may have been timestamped before the input.
    // Give held controls a positive time step even when this frame only
    // redraws the joystick or the vehicle has not started accelerating.
    if (!dt && (lift || throttle || assist?.target)) frames.animate(tick, rate());
    const previousSpeed = velocity;
    const goal = brake ? 0 : (assist?.cruise ?? stride) * throttle;
    if (assist?.cruise !== undefined || p.mode === "walk" || p.mode === "fly") velocity = goal;
    else {
      const step = dt * (brake ? 38 : !goal ? 16 : p.mode === "bike" ? 12 : 14);
      velocity += T.MathUtils.clamp(goal - velocity, -step, step);
    }
    if (velocity === 0 && previousSpeed !== 0 && (p.mode === "bike" || p.mode === "car"))
      needsDraw = true;
    const anim = jump > 0 || vertical > 0;
    if (!turn && !velocity && !lift && !needsDraw && !anim && !aligning && !assist?.cruise) {
      save();
      return;
    }
    p.yaw += (assist?.cruise === undefined ? turn : 0) * dt * (p.mode === "car" ? 1.12 : 1.55);
    let liftRate = 0;
    if (lift) {
      const prev = p.height ?? 84;
      p.height = T.MathUtils.clamp(prev + lift * dt * climbRate(boost), 8, 220);
      if (dt) liftRate = (p.height - prev) / dt;
      if (p.height === 8 && lift < 0 && deploy()) return;
      if (p.height !== prev) dirty = needsDraw = true;
    }
    const d = velocity * dt;
    const steps = Math.ceil(Math.abs(d) / 0.22);
    let awaitingGround = false;
    let moved = 0,
      h = groundHeight;
    for (let i = 0; i < steps; i++) {
      const step = d / steps;
      if (p.mode === "fly" && altitude < base(p.x, p.z) + Math.min(p.height ?? 84, 9) - 1) break;
      const x = p.x + Math.sin(p.yaw) * step,
        z = p.z - Math.cos(p.yaw) * step;
      if (!inside(x, z)) break;
      const tile = walkTile(x, z);
      if (!terrainReady(tile)) {
        waitForTerrain(tile);
        awaitingGround = true;
        break;
      }
      if ((p.mode === "car" || p.mode === "bike") && onStairs(x, z)) {
        if (!stairsWarning) alert("前方是台阶，请下车步行");
        stairsWarning = true;
        break;
      }
      stairsWarning = false;
      if (p.mode !== "fly") {
        const next = ground(x, z);
        if (next == null || h == null || Math.abs(h - next) > 0.73) break;
        h = next;
      } else if (altitude < roof(x, z) + 2.4) break;
      p.x = x;
      p.z = z;
      moved += step;
    }
    if (d && !moved) {
      velocity = 0;
      // A wall or shoreline stops us before keyup. Let the traveler finish
      // the transition from running to standing before the scene sleeps.
      if (previousSpeed !== 0) needsDraw = true;
    }
    if (
      !turn &&
      !moved &&
      !needsDraw &&
      !anim &&
      !aligning &&
      (!assist?.cruise || awaitingGround)
    ) {
      save();
      return;
    }
    if (moved || turn) {
      dirty = true;
      heading = p.yaw;
    }
    groundHeight = h;
    if (dt > 0 && (jump || vertical)) {
      jump = Math.max(0, jump + vertical * dt - 6.9 * dt * dt);
      vertical = jump > 0 ? vertical - 13.8 * dt : 0;
    }
    const target = cameraHeight(h);
    altitude = followHeight(altitude, target, dt, !moved && !lift);
    needsDraw = altitude !== target || jump > 0 || vertical > 0;
    if (orbit && moved) {
      orbit *= Math.exp(-dt * 5);
      if (Math.abs(orbit) < 0.001) orbit = 0;
    }
    if (moved || turn || lift || anim || aligning || drag) frames.motion();
    present(
      now,
      dt,
      moved,
      turn,
      p.mode === "fly" && boost && !!(moved || liftRate),
      heldMs,
      liftRate,
    );
    if (turn || velocity || lift || needsDraw || aligning || (assist?.cruise && !awaitingGround))
      frames.animate(tick, rate());
  }
  function present(
    now: number,
    dt: number,
    moved: number,
    turn: number,
    boosted: boolean,
    heldMs?: number,
    liftRate = 0,
  ) {
    camera.position.set(p.x, altitude + jump, p.z);
    camera.rotation.set(pitch, -p.yaw, 0, "YXZ");
    if (meter && model.userData.elevation) {
      const text =
        "相对高程约 " +
        Math.round(base(p.x, p.z)) +
        " 米" +
        (p.mode === "fly"
          ? " · 离地 " + Math.max(0, Math.round(altitude - base(p.x, p.z))) + " 米"
          : "");
      if (meter.textContent !== text) meter.textContent = text;
    }
    if (ui) {
      const more = ui.frame({
        pose: p,
        glide,
        boosted,
        liftRate,
        passenger: ui.passenger(),
        eye: altitude + jump,
        pitch,
        heading,
        orbit,
        jump,
        speed: dt ? moved / dt : 0,
        step: moved,
        steering: turn,
        dt,
        time: now / 1000,
        grounded:
          p.mode !== "fly" && Math.abs(altitude - cameraHeight(groundHeight)) < 0.65 && !jump,
      });
      needsDraw = needsDraw || more;
    }
    if (heldMs !== undefined) frames.request();
    else frames.draw();
    // Turning the camera while standing still also counts as motion.
    // Input release, suspension and the final full-resolution draw flush
    // the exact pose. During a gesture only checkpoint long movements.
    if (dirty && now - lastSaved > 1400) save();
  }
  let lastSaved = 0,
    stairsWarning = false;
  function enter(s: Pose, remember = false) {
    stop();
    arrived = false;
    active = true;
    paused = false;
    stairsWarning = false;
    controls.enabled = false;
    panel.hidden = false;
    document.body.classList.add("playing");
    p = { ...s };
    orbit = 0;
    pitch = s.pitch ?? (s.mode === "fly" ? -0.5 : 0);
    heading = s.yaw;
    jump = vertical = velocity = 0;
    groundHeight = p.mode === "fly" ? null : ground(p.x, p.z);
    glide = undefined;
    if (p.mode === "fly" && p.gliding) {
      altitude = base(p.x, p.z) + (p.height ?? 84);
      if (!deploy(true)) {
        delete p.gliding;
        p.height = Math.max(8, p.height ?? 84);
      }
    }
    if (!glide) altitude = cameraHeight(groundHeight);
    camera.fov = 70;
    last = lastSaved = performance.now();
    dirty = remember;
    show();
    needsDraw = true;
    tick(last);
    save();
  }
  if (!ui) {
    start.onclick = () => enter(spawn);
    resume.onclick = () => enter(read() ?? spawn);
  }
  const commands: Record<string, string> = {
    Escape: "map",
    KeyM: "map",
    KeyE: "car",
    KeyB: "bike",
    KeyF: "fly",
    KeyV: "view",
    KeyC: "center",
    KeyH: "pause",
    Slash: "pause",
    KeyT: "light",
    KeyP: "photo",
    KeyG: "bearing",
    KeyJ: "progress",
  };
  window.addEventListener("keydown", (e) => {
    // A cached scene can finish switching between window listeners on one
    // keydown. Never claim M or Escape again in the newly active scene.
    if (e.defaultPrevented || !active || paused || e.altKey || e.ctrlKey || e.metaKey) return;
    const code = bindings[e.code] ?? e.code;
    if (directions.includes(code)) {
      e.preventDefault();
      if (e.repeat) return;
      if (code === "KeyW" || code === "KeyS") unavailable.clear();
      keys.add(code);
      if (code === "Space") leap();
      if (code === "ShiftLeft" || code === "ShiftRight") wake();
      else wake(code, e.timeStamp);
    } else if (commands[code] && !e.repeat) {
      if (code === "Escape" && document.pointerLockElement === canvas) return;
      e.preventDefault();
      command(commands[code]);
    }
  });
  window.addEventListener("keyup", (e) => {
    const code = bindings[e.code] ?? e.code;
    release(code, e.timeStamp);
    if (keys.delete(code)) {
      if (!pressed("KeyW")) arrived = false;
      redraw();
    }
    save();
  });
  function suspend() {
    resetInput();
    if (active) {
      paused = true;
      frames.cancel();
      ui?.paused(true);
    }
  }
  function resumeMotion() {
    if (active && frames.visible && !(ui && document.querySelector("dialog[open]"))) {
      paused = false;
      ui?.paused(false);
      if (needsDraw || ui) redraw();
    }
  }
  window.addEventListener("blur", () => {
    resetInput();
    if (ui) redraw();
  });
  window.addEventListener("pagehide", suspend);
  window.addEventListener("nju-pause", suspend);
  window.addEventListener("nju-resume", resumeMotion);
  window.addEventListener("pageshow", resumeMotion);
  document.addEventListener("visibilitychange", () =>
    document.hidden ? suspend() : resumeMotion(),
  );
  for (const b of panel.querySelectorAll("button")) {
    const code = b.dataset.key;
    if (!code) {
      b.onclick = () => command(b.id);
      continue;
    }
    if (ui && b.closest("#pad")) continue;
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      if (code === "KeyW" || code === "KeyS") unavailable.clear();
      pointers.set(e.pointerId, code);
      wake(e.pointerId, e.timeStamp);
    };
    b.onpointerup = (e) => release(e.pointerId, e.timeStamp);
    b.onlostpointercapture = (e) => {
      unsampled.delete(e.pointerId);
      if (pointers.delete(e.pointerId)) {
        if (ui) redraw();
        else wake();
      }
      save();
    };
  }
  if (ui) {
    const pad = document.getElementById("pad")!,
      knob = document.getElementById("stick")!;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== stick) return;
      const rect = pad.getBoundingClientRect(),
        dx = e.clientX - rect.left - rect.width / 2,
        dy = e.clientY - rect.top - rect.height / 2;
      const radius = rect.width * 0.32,
        max = Math.max(radius, Math.hypot(dx, dy));
      const x = dx / max,
        y = dy / max;
      turnAxis = Math.abs(x) > 0.14 ? x : 0;
      const push = Math.abs(y) > 0.14 ? -y : 0;
      if (push && Math.sign(push) !== Math.sign(pushAxis)) unavailable.clear();
      pushAxis = push;
      knob.style.transform = "translate(" + x * radius + "px," + y * radius + "px)";
      needsDraw = true;
      wake(e.pointerId, e.timeStamp);
    };
    pad.onpointerdown = (e) => {
      if (stick === undefined) {
        stick = e.pointerId;
        pad.setPointerCapture(e.pointerId);
        move(e);
      }
    };
    pad.onpointermove = move;
    pad.onpointerup = (e) => release(e.pointerId, e.timeStamp);
    pad.onlostpointercapture = (e) => {
      unsampled.delete(e.pointerId);
      if (stick === e.pointerId) {
        stick = undefined;
        turnAxis = pushAxis = 0;
        arrived = false;
        knob.style.transform = "";
        redraw();
        save();
      }
    };
  }
  function look(x: number, y: number) {
    if (!x && !y) return;
    if (
      p.mode === "car" &&
      !ui?.passenger() &&
      !velocity &&
      document.body.dataset.camera === "third"
    ) {
      const next = orbit + x * 0.005;
      orbit = Math.atan2(Math.sin(next), Math.cos(next));
    } else p.yaw += x * 0.005;
    pitch = T.MathUtils.clamp(pitch - y * 0.005, -1.42, 1.22);
    dirty = true;
    ui?.action("manual");
    frames.motion();
    redraw();
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (active && !paused && !drag && document.pointerLockElement !== canvas) {
      canvas.setPointerCapture(e.pointerId);
      drag = e;
      dragged = false;
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!active || paused || drag?.pointerId !== e.pointerId) return;
    look(e.clientX - drag.clientX, e.clientY - drag.clientY);
    dragged = true;
    drag = e;
  });
  canvas.addEventListener("lostpointercapture", (e) => {
    if (drag?.pointerId === e.pointerId) {
      drag = null;
      save();
    }
  });
  if (ui) {
    canvas.addEventListener("click", (e) => {
      if (
        !active ||
        paused ||
        dragged ||
        e.pointerType !== "mouse" ||
        !canvas.requestPointerLock ||
        document.pointerLockElement
      )
        return;
      try {
        canvas.requestPointerLock()?.catch(() => alert("可直接拖动画面环顾"));
      } catch {
        alert("可直接拖动画面环顾");
      }
    });
    document.addEventListener("mousemove", (e) => {
      if (active && !paused && document.pointerLockElement === canvas)
        look(e.movementX * 0.55, e.movementY * 0.55);
    });
    document.addEventListener("pointerlockchange", () => {
      if (!document.pointerLockElement) resetInput();
    });
  }
  return Object.assign(exit, {
    start: () => enter(spawn, true),
    resume: () => enter(read() ?? spawn),
    enter,
    walkable,
    save,
    ground,
    redraw,
    command,
    halt: () => {
      arrived = true;
      velocity = 0;
      redraw();
    },
    snapshot: () => ({ ...p, pitch }),
    pose: () => p,
    getHeading: () => heading,
    clearance,
    face: (angle: number, tilt = 0) => {
      orbit = 0;
      p.yaw = heading = angle;
      pitch = p.mode === "fly" ? -0.5 : tilt;
      dirty = true;
      redraw();
      save();
    },
    place: (place: Place) => {
      const to = approach(place, walkable);
      if (!to) {
        alert("附近没有安全落点，已切换至飞行");
        enter({ x: place.x, z: place.z, yaw: 0, mode: "fly" }, true);
        return;
      }
      const yaw = distance(place, to) < 1 ? 0 : bearing(to, place);
      // A curated view is valid only on the checked approach, never on a
      // fallback point beyond another face of the building.
      const framing = to === place.landing ? place.framing : undefined;
      enter({ ...to, yaw, ...framing, mode: "walk" }, true);
    },
    visit(x: number, z: number) {
      enter({ x, z: Math.min(600, z + 85), yaw: 0, mode: "fly" }, true);
    },
  });
}
