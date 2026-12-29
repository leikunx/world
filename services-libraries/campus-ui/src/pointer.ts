/** Bind once for the lifetime of the play canvas. The service owns camera and save state. */
export function bindPointerLook(
  canvas: HTMLCanvasElement,
  options: {
    active: () => boolean;
    look: (x: number, y: number) => void;
    save: () => void;
    lock?: { denied: () => void; reset: () => void };
  },
) {
  const { active, look, save, lock } = options;
  let drag: PointerEvent | null = null;
  // A click can follow capture loss. Only a new accepted press clears this flag.
  let dragged = false;
  canvas.addEventListener("pointerdown", (e) => {
    if (active() && !drag && document.pointerLockElement !== canvas) {
      canvas.setPointerCapture(e.pointerId);
      drag = e;
      dragged = false;
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!active() || drag?.pointerId !== e.pointerId) return;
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
  if (lock) {
    canvas.addEventListener("click", (e) => {
      if (
        !active() ||
        dragged ||
        e.pointerType !== "mouse" ||
        !canvas.requestPointerLock ||
        document.pointerLockElement
      )
        return;
      try {
        canvas.requestPointerLock()?.catch(() => lock.denied());
      } catch {
        lock.denied();
      }
    });
    document.addEventListener("mousemove", (e) => {
      if (active() && document.pointerLockElement === canvas)
        look(e.movementX * 0.55, e.movementY * 0.55);
    });
    document.addEventListener("pointerlockchange", () => {
      if (!document.pointerLockElement) lock.reset();
    });
  }
  return {
    get dragging() {
      return drag !== null;
    },
    reset() {
      drag = null;
    },
  };
}

/** Bind down and move only. The service handles short taps and capture loss. */
export function bindJoystick(
  pad: HTMLElement,
  knob: HTMLElement,
  move: (turn: number, push: number, event: PointerEvent) => void,
) {
  let owner: number | undefined;
  function steer(e: PointerEvent) {
    if (owner !== e.pointerId) return;
    const rect = pad.getBoundingClientRect(),
      dx = e.clientX - rect.left - rect.width / 2,
      dy = e.clientY - rect.top - rect.height / 2;
    const radius = rect.width * 0.32,
      max = Math.max(radius, Math.hypot(dx, dy));
    const x = dx / max,
      y = dy / max;
    // Keep the knob moving even when both axes are inside the dead zone.
    knob.style.transform = "translate(" + x * radius + "px," + y * radius + "px)";
    move(Math.abs(x) > 0.14 ? x : 0, Math.abs(y) > 0.14 ? -y : 0, e);
  }
  pad.onpointerdown = (e) => {
    if (owner !== undefined) return;
    owner = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    steer(e);
  };
  pad.onpointermove = steer;
  return {
    reset() {
      owner = undefined;
    },
    release(id: number) {
      if (owner !== id) return false;
      owner = undefined;
      return true;
    },
  };
}
