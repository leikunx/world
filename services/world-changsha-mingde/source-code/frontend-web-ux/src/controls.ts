import { el } from "./hud";
import type { State } from "./navigation";
import { stride, turnRide, type Ride } from "./footing";
export type Look = {
  yaw: number;
  pitch: number;
  zoom: number;
  adjust: (zoom: number, x: number, y: number, dx?: number, dy?: number) => void;
  home: () => void;
};
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b));
export const turn = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
interface Handlers {
  bird: () => Look | undefined;
  paused: () => boolean;
  takeOver: () => void;
  wake: () => void;
  change: () => void;
  ride: () => Ride | undefined;
  canRide: () => boolean;
  challenge: () => void;
}
export function control(canvas: HTMLCanvasElement, st: State, h: Handlers) {
  const down = new Set<string>();
  const markers = el("markers");
  let clickOrigin: { x: number; z: number } | undefined;
  const locked = () => document.pointerLockElement === canvas;
  document.addEventListener("mousemove", (e) => {
    if (!locked() || h.paused() || h.bird()) return;
    if (e.movementX || e.movementY) {
      turnRide(st, turn(st.yaw + e.movementX * 0.0025), h.ride());
      st.pitch = clamp(st.pitch - e.movementY * 0.0025, -1.43, 1.42);
      h.change();
    }
  });
  document.addEventListener("pointerlockchange", () =>
    document.body.classList.toggle("locked", locked()),
  );
  const pointers = new Map<number, [number, number]>();
  let pinchScale = 0;
  let stick: number | undefined,
    side = 0,
    push = 0;
  const stickZone = el("stick"),
    knob = stickZone.firstElementChild as HTMLElement;
  function unstick() {
    stick = undefined;
    push = side = 0;
    knob.style.transform = "";
  }
  const boost = el("boost");
  let sprint = false;
  let held: { id: number; time: number; previous: boolean } | undefined;
  function run(value: boolean) {
    sprint = value;
    boost.setAttribute("aria-pressed", String(value));
  }
  // A short tap keeps sprint engaged for one-handed play. A longer hold
  // runs only while the second finger stays down beside the joystick.
  boost.onpointerdown = (e) => {
    if (h.paused() || h.bird() || held || e.button !== 0) return;
    h.takeOver();
    held = { id: e.pointerId, time: e.timeStamp, previous: sprint };
    boost.setPointerCapture(e.pointerId);
    run(true);
  };
  boost.onpointerup = (e) => {
    if (held?.id !== e.pointerId) return;
    run(e.timeStamp - held.time < 300 && !held.previous);
    held = undefined;
  };
  boost.onlostpointercapture = boost.onpointercancel = (e) => {
    if (held?.id !== e.pointerId) return;
    held = undefined;
    run(false);
  };
  boost.onclick = (e) => {
    if (e.detail === 0 && !h.paused() && !h.bird()) run(!sprint);
  };
  function reset() {
    held = undefined;
    if (sprint) run(false);
    unstick();
    clickOrigin = undefined;
    if (locked()) document.exitPointerLock();
    down.clear();
    pointers.clear();
  }
  function home() {
    const bird = h.bird();
    if (!bird || h.paused()) return;
    reset();
    bird.home();
    h.change();
  }
  // The compass is created only when the aerial route has loaded.
  el("overlay").addEventListener("click", (e) => {
    if (e.target instanceof Element && e.target.closest("#compass")) home();
  });
  const actions: Record<string, string> = {
    KeyF: "flight",
    KeyM: "map",
    KeyR: "bird",
    KeyT: "sky",
    KeyN: "sky",
    KeyV: "viewpoint",
    KeyC: "center",
    KeyX: "costume",
    KeyK: "skin",
    KeyP: "photo",
    KeyG: "guide",
    KeyJ: "activity",
    KeyL: "sky",
    Pause: "pause",
    Slash: "help",
  };
  const movement = [
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "KeyE",
    "KeyQ",
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "ShiftLeft",
    "ShiftRight",
  ];
  window.addEventListener("keydown", (e) => {
    if (h.paused() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (
      e.code === "Home" ||
      (e.code === "Space" &&
        !(e.target instanceof HTMLButtonElement && e.target.matches(":focus-visible")))
    ) {
      e.preventDefault();
      if (!e.repeat) el(e.code === "Home" ? "center" : h.bird() ? "pause" : "leap").click();
      return;
    }
    if (!e.repeat) {
      if (e.code === "KeyY" && !h.bird()) {
        e.preventDefault();
        h.challenge();
        return;
      }
      if (e.code === "KeyB" || (!st.flying && !h.bird() && e.code === "KeyE")) {
        if (h.bird() || (e.code === "KeyB" && !h.canRide())) el("bird").click();
        else el(e.code === "KeyB" ? "bike" : "car").click();
        e.preventDefault();
        return;
      }
      if (e.code === "KeyH") document.body.classList.toggle("clean");
      if (e.code === "Escape") {
        if (locked()) document.exitPointerLock();
        if (document.body.classList.contains("clean")) document.body.classList.remove("clean");
        else if (h.bird()) el("back").click();
        else h.takeOver();
      }
      if (actions[e.code]) {
        e.preventDefault();
        el(actions[e.code]!).click();
      }
    }
    if (
      !movement.includes(e.code) ||
      (!st.flying && !h.bird() && (e.code === "KeyE" || e.code === "KeyQ"))
    )
      return;
    if (!down.has(e.code)) h.wake();
    down.add(e.code);
    if (e.code.startsWith("Shift")) return;
    e.preventDefault();
    h.takeOver();
  });
  window.addEventListener("keyup", (e) => {
    if (down.delete(e.code) && down.size) h.wake();
  });
  window.addEventListener("blur", reset);
  document.addEventListener("visibilitychange", reset);
  function pinch() {
    const [a, b] = [...pointers.values()];
    if (!a || !b) return;
    return {
      x: (a[0] + b[0]) / 2,
      y: (a[1] + b[1]) / 2,
      span: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
    };
  }
  function startDrag(e: PointerEvent) {
    if (h.paused() || e.button !== 0 || pointers.size >= 2 || locked()) return;
    clickOrigin =
      e.pointerType === "mouse" && !h.bird() ? { x: e.clientX, z: e.clientY } : undefined;
    const marker = e.currentTarget === markers;
    if (marker && !e.shiftKey && e.pointerType !== "touch") return;
    h.takeOver();
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    const bird = h.bird();
    // Use the initial span so translating both fingers at maximum zoom
    // cannot accumulate scale drift from alternating pointer events.
    if (bird && pointers.size === 2) {
      pinchScale = bird.zoom / pinch()!.span;
      for (const id of pointers.keys()) canvas.setPointerCapture(id);
    } else if (!marker || e.shiftKey) canvas.setPointerCapture(e.pointerId);
  }
  function drag(e: PointerEvent) {
    if (clickOrigin && Math.hypot(clickOrigin.x - e.clientX, clickOrigin.z - e.clientY) > 4)
      clickOrigin = undefined;
    const p = pointers.get(e.pointerId);
    if (!p || h.paused()) return;
    const dx = e.clientX - p[0],
      dy = e.clientY - p[1];
    // Keep a light touch on a landmark a tap. A drag or a second finger
    // transfers control to the map without accidentally entering the walk.
    if (e.currentTarget === markers) {
      if (Math.hypot(dx, dy) < 7) return;
      canvas.setPointerCapture(e.pointerId);
    }
    p[0] = e.clientX;
    p[1] = e.clientY;
    const bird = h.bird();
    if (bird && pointers.size === 2) {
      const { x, y, span } = pinch()!;
      bird.adjust(span * pinchScale, x, y, dx / 2, dy / 2);
    } else if (bird && e.shiftKey) {
      bird.adjust(bird.zoom, e.clientX, e.clientY, dx, dy);
    } else if (pointers.size === 1) {
      const k = e.pointerType === "touch" ? 0.0058 : 0.0038;
      if (bird) {
        bird.yaw = turn(bird.yaw - dx * k);
        bird.pitch = clamp(bird.pitch + dy * k, 0.34, 1.55);
      } else {
        turnRide(st, turn(st.yaw + dx * k), h.ride());
        st.pitch = clamp(st.pitch - dy * k, -1.43, 1.42);
      }
    }
    h.change();
  }
  function endDrag(e: PointerEvent) {
    if (
      clickOrigin &&
      e.type === "pointerup" &&
      e.currentTarget === canvas &&
      !h.paused() &&
      !h.bird() &&
      !document.querySelector("#south-door:not([hidden])") &&
      canvas.requestPointerLock
    ) {
      try {
        canvas.requestPointerLock()?.catch(() => {});
      } catch {
        /* Keep drag controls. */
      }
    }
    clickOrigin = undefined;
    pointers.delete(e.pointerId);
  }
  for (const target of [canvas, markers]) {
    target.onpointerdown = startDrag;
    target.onpointermove = drag;
    target.onpointercancel = target.onpointerup = endDrag;
  }
  canvas.onlostpointercapture = endDrag;
  function wheel(e: WheelEvent) {
    const bird = h.bird();
    if (!bird || h.paused()) return;
    e.preventDefault();
    h.takeOver();
    bird.adjust(bird.zoom * Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY);
    h.change();
  }
  // A marker or its leader line can be directly under the wheel cursor.
  canvas.addEventListener("wheel", wheel, { passive: false });
  markers.addEventListener("wheel", wheel, { passive: false });
  function steer(e: PointerEvent) {
    if (stick !== e.pointerId) return;
    const rect = stickZone.getBoundingClientRect();
    const u = e.clientX - rect.left - rect.width / 2,
      v = e.clientY - rect.top - rect.height / 2;
    const r = rect.width * 0.307;
    const norm = Math.max(r, Math.hypot(u, v));
    side = u / norm;
    push = -v / norm;
    h.wake();
    knob.style.transform = "translate(" + side * r + "px," + -push * r + "px)";
  }
  stickZone.onpointerdown = (e) => {
    if (h.paused() || stick !== undefined) return;
    e.preventDefault();
    h.takeOver();
    stickZone.setPointerCapture(e.pointerId);
    stick = e.pointerId;
    steer(e);
  };
  stickZone.onpointermove = steer;
  stickZone.onpointercancel =
    stickZone.onlostpointercapture =
    stickZone.onpointerup =
      (e) => {
        if (stick === e.pointerId) {
          unstick();
          if (down.size) h.wake();
        }
      };
  for (const [id, code] of [
    ["higher", "KeyE"],
    ["lower", "KeyQ"],
  ] as const) {
    const btn = el(id);
    btn.onpointerdown = (e) => {
      if (h.paused() || h.bird()) return;
      h.takeOver();
      btn.setPointerCapture(e.pointerId);
      down.add(code);
      h.wake();
    };
    btn.onpointercancel =
      btn.onpointerup =
      btn.onlostpointercapture =
        () => {
          if (down.delete(code) && down.size) h.wake();
        };
  }
  const diff = (a: string, b: string) => Number(down.has(a)) - Number(down.has(b));
  function axes(transfer = false) {
    return {
      lift: transfer ? 0 : diff("KeyE", "KeyQ"),
      forward: push + diff("KeyW", "KeyS"),
      right: side + diff("KeyD", "KeyA"),
      boost: sprint || down.has("ShiftLeft") || down.has("ShiftRight"),
    };
  }
  function frame(dt: number, transfer?: (climb: number) => void) {
    const modifiers = Number(down.has("ShiftLeft")) + Number(down.has("ShiftRight"));
    if (down.size === modifiers && !push && !side) return false;
    const bird = h.bird();
    const yaw = diff("ArrowRight", "ArrowLeft"),
      pitch = diff("ArrowUp", "ArrowDown");
    if (bird) {
      const before = { yaw: bird.yaw, pitch: bird.pitch, zoom: bird.zoom };
      const turnRate = yaw + diff("KeyD", "KeyA");
      if (turnRate) bird.yaw = turn(bird.yaw + dt * turnRate);
      bird.pitch = clamp(bird.pitch + pitch * dt, 0.34, 1.55);
      bird.zoom = clamp(bird.zoom + dt * diff("KeyW", "KeyS"), 0.66, 3.8);
      return before.yaw !== bird.yaw || before.pitch !== bird.pitch || before.zoom !== bird.zoom;
    } else {
      const { x, z, altitude, yaw: previousYaw, pitch: previousPitch } = st;

      st.pitch = clamp(st.pitch + pitch * dt * 1.19, -1.43, 1.42);
      if (transfer) {
        if (yaw) st.yaw = turn(st.yaw + yaw * dt * 1.8);
        transfer(diff("KeyE", "KeyQ"));
        return true;
      }
      const { forward, right, boost, lift } = axes();
      stride(st, h.ride(), dt, forward, right, lift, boost, yaw);
      return (
        x !== st.x ||
        z !== st.z ||
        altitude !== st.altitude ||
        previousYaw !== st.yaw ||
        previousPitch !== st.pitch
      );
    }
  }
  return { frame, reset, axes };
}
