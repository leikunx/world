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
