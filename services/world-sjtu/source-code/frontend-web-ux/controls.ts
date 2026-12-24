import { canvas } from "./renderer";
import { isDialog } from "./ui";
import { clamp } from "./places";
import type { Input } from "./movement";
export function controls(
  stick: HTMLElement,
  redraw: () => void,
  look: (x: number, y: number) => void,
  press: (key: string) => void,
  release: () => void,
  zoom: (scale: number) => void,
  tap: (x: number, y: number) => void,
) {
  const held = new Set<string>();
  const touch = new Map<number, { x: number; y: number }>();
  const pressed = (...keys: string[]) => +keys.some((key) => held.has(key));
  const thumb = stick.firstElementChild as HTMLElement;
  let joy = -1,
    h = 0,
    v = 0,
    r = 0;
  let candidate: { x: number; y: number } | undefined;
  let lock = false;
  const releaseStick = () => {
    joy = -1;
    h = v = 0;
    thumb.style.transform = "none";
    stick.classList.remove("active");
  };
  function clear() {
    held.clear();
    touch.clear();
    candidate = undefined;
    releaseStick();
    r = 0;
    release();
  }
  const motionKeys = [
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "KeyQ",
    "Space",
    "ShiftRight",
    "ShiftLeft",
    "ArrowRight",
    "ArrowLeft",
    "ArrowUp",
    "ArrowDown",
  ];
  window.addEventListener("keydown", (e) => {
    if (e.isComposing || e.altKey || e.metaKey || e.ctrlKey) return;
    if (isDialog()) {
      if (e.code === "KeyM") document.querySelector<HTMLDialogElement>("dialog[open]")?.close();
      return;
    }
    if (
      e.code === "Space" &&
      document.activeElement instanceof HTMLButtonElement &&
      e.target === document.activeElement &&
      document.activeElement.matches(":focus-visible")
    )
      return;
    if (motionKeys.includes(e.code)) {
      // Once movement resumes, Space belongs to the driver, even if the last
      // action was a pointer click on the mode button. Preserve Tab activation.
      if (document.activeElement !== canvas) canvas.focus({ preventScroll: true });
      e.preventDefault();
      held.add(e.code);
      redraw();
    }
    if (!e.repeat) press(e.code);
  });
  window.addEventListener("keyup", (e) => {
    if (held.delete(e.code)) redraw();
  });
  const move = (e: PointerEvent) => {
    if (e.pointerId !== joy) return;
    const box = stick.getBoundingClientRect();
    const X = e.clientX - box.x - box.width / 2,
      Y = e.clientY - box.y - box.height / 2;
    const max = box.width * 0.343;
    const s = Math.max(1, Math.hypot(X, Y) / max);
    h = X / s / max;
    v = -Y / s / max;
    if (Math.abs(h) < 0.12) h = 0;
    if (Math.abs(v) < 0.12) v = 0;
    thumb.style.transform = "translate(" + h * max + "px," + -v * max + "px)";
    redraw();
  };
  stick.onpointerdown = (e) => {
    e.preventDefault();
    if (joy !== -1) return;
    joy = e.pointerId;
    stick.setPointerCapture(joy);
    stick.classList.add("active");
    move(e);
  };
  stick.onpointermove = move;
  stick.onlostpointercapture =
    stick.onpointercancel =
    stick.onpointerup =
      (e) => {
        if (e.pointerId === joy) {
          releaseStick();
          redraw();
        }
      };
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || isDialog() || lock) return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    touch.set(e.pointerId, { x: e.clientX, y: e.clientY });
    candidate = touch.size === 1 ? { x: e.clientX, y: e.clientY } : undefined;
  };
  function span() {
    const [a, b] = [...touch.values()];
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
  canvas.onpointermove = (e) => {
    if (lock || isDialog()) return;
    const t = touch.get(e.pointerId);
    if (!t) return;
    const a = span(),
      dx = e.clientX - t.x,
      dy = e.clientY - t.y;
    t.x = e.clientX;
    t.y = e.clientY;
    if (candidate && Math.hypot(t.x - candidate.x, t.y - candidate.y) > 4) candidate = undefined;
    if (a > 1) {
      const b = span();
      if (b > 2) zoom(a / b);
    } else if (!candidate && touch.size === 1) look(-dx * 0.0045, dy * 0.004);
  };
  canvas.onpointerup = (e) => {
    if (!touch.delete(e.pointerId)) return;
    if (candidate && Math.hypot(candidate.x - e.clientX, candidate.y - e.clientY) < 5) {
      if (e.pointerType === "mouse" && canvas.requestPointerLock) {
        const promise = canvas.requestPointerLock();
        if (promise) promise.catch(() => {});
      } else tap(e.clientX, e.clientY);
    }
    candidate = undefined;
  };
  canvas.onpointercancel = () => clear();
  canvas.onlostpointercapture = (e) => {
    if (touch.has(e.pointerId)) clear();
  };
  document.addEventListener("pointerlockchange", () => {
    lock = document.pointerLockElement === canvas;
    candidate = undefined;
    touch.clear();
    document.body.classList.toggle("locked", lock);
  });
  document.addEventListener("mousemove", (e) => {
    if (lock && !isDialog()) look(e.movementX * 0.0025, -e.movementY * 0.0023);
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 16 : 1) * 0.0014, -0.6, 0.6)));
    },
    { passive: false },
  );
  function hold(b: HTMLElement, key: string) {
    let id = -1;
    b.onpointerdown = (e) => {
      e.preventDefault();
      id = e.pointerId;
      b.setPointerCapture(id);
      held.add(key);
      press(key);
      redraw();
    };
    b.onpointercancel =
      b.onlostpointercapture =
      b.onpointerup =
        (e) => {
          if (e.pointerId === id) {
            held.delete(key);
            id = -1;
            redraw();
          }
        };
  }
  for (const name of ["blur", "sjtu:release", "pagehide", "orientationchange", "resize"])
    window.addEventListener(name, clear);
  document.addEventListener("visibilitychange", clear);
  function sample(): Input {
    return {
      forward: clamp(pressed("KeyW", "ArrowUp") - pressed("KeyS", "ArrowDown") + v, -1, 1),
      right: clamp(pressed("KeyD") - pressed("KeyA") + h, -1, 1),
      turn: pressed("ArrowRight") - pressed("ArrowLeft"),
      rise: pressed("Space", "rise") - pressed("KeyQ", "sink") + r,
      brake: !!pressed("Space", "brake"),
      fast: !!pressed("ShiftLeft", "ShiftRight", "fast") || Math.abs(v) > 0.96,
    };
  }
  return { clear, sample, hold };
}
