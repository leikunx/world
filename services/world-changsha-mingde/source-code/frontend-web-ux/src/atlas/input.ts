import type { Lens } from "./camera";
type Finger = {
  x: number;
  y: number;
  startX: number;
  startY: number;
  pan: boolean;
  moved: boolean;
  marker: HTMLElement | null;
};
type Actions = {
  gesture: () => void;
  finish: () => void;
  pick: (x: number, y: number) => void;
  command: (id: string) => void;
  nudge: (dx: number, dy: number) => boolean;
  hover: (x: number, y: number) => void;
};

export function input(
  canvas: HTMLCanvasElement,
  markers: HTMLElement,
  lens: Lens,
  actions: Actions,
) {
  const fingers = new Map<number, Finger>();
  let rect = canvas.getBoundingClientRect(),
    span = 0,
    suppressTap = false;
  function pair() {
    const [p, q] = Array.from(fingers.values()) as [Finger, Finger];
    return {
      x: (p.x + q.x) / 2,
      y: (p.y + q.y) / 2,
      d: Math.max(2, Math.hypot(p.x - q.x, p.y - q.y)),
    };
  }
  function reset() {
    fingers.clear();
    canvas.classList.remove("dragging");
  }
  function down(e: PointerEvent) {
    if ((e.button !== 0 && e.button !== 2 && e.button !== 1) || fingers.size > 1) return;
    rect = canvas.getBoundingClientRect();
    if (!fingers.size) suppressTap = false;
    const marker =
      e.target instanceof Element ? e.target.closest<HTMLElement>("[data-mark]") : null;
    fingers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      pan: e.button !== 0 || e.shiftKey || e.ctrlKey,
      moved: false,
      marker,
    });
    if (!marker) canvas.setPointerCapture(e.pointerId);
    if (fingers.size === 2) {
      span = pair().d * lens.pose.span;
      suppressTap = true;
      for (const [id, finger] of fingers) {
        finger.moved = true;
        canvas.setPointerCapture(id);
      }
    }
  }
  function move(e: PointerEvent) {
    const p = fingers.get(e.pointerId);
    if (!p) {
      if (e.pointerType === "mouse" && !fingers.size && e.target === canvas)
        actions.hover(e.offsetX, e.offsetY);
      return;
    }
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (!p.moved) {
      if (
        Math.hypot(e.clientX - p.startX, e.clientY - p.startY) < (e.pointerType === "touch" ? 6 : 3)
      )
        return;
      p.moved = true;
      if (p.marker) canvas.setPointerCapture(e.pointerId);
      suppressTap = true;
    }
    p.x = e.clientX;
    p.y = e.clientY;
    canvas.classList.add("dragging");
    if (fingers.size === 2) {
      const { x, y, d } = pair();
      lens.adjust((lens.pose.span * d) / span, x - rect.left, y - rect.top, dx / 2, dy / 2);
    } else if (p.pan || e.shiftKey) lens.adjust(1, p.x - rect.left, p.y - rect.top, dx, dy);
    else {
      const speed = e.pointerType === "touch" ? 0.006 : 0.0041;
      lens.orbit(-dx * speed, dy * speed);
    }
    actions.gesture();
  }
  function up(e: PointerEvent) {
    const p = fingers.get(e.pointerId);
    if (!p) return;
    fingers.delete(e.pointerId);
    if (fingers.size) return;
    reset();
    if (e.type === "pointerup" && !suppressTap && !p.moved && !p.pan && !p.marker && e.button === 0)
      actions.pick(e.clientX - rect.left, e.clientY - rect.top);
    else if (p.moved) actions.finish();
  }
  markers.addEventListener(
    "click",
    (e) => {
      if (e.detail && suppressTap) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );
  let settled = 0;
  for (const el of [canvas, markers]) {
    el.onpointerdown = down;
    el.onpointermove = move;
    el.onpointerup = up;
    el.onpointercancel = up;
    el.oncontextmenu = (e) => e.preventDefault();
    el.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const bounds = canvas.getBoundingClientRect();
        const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? bounds.height : 1);
        lens.adjust(Math.exp(-delta * 0.00145), e.clientX - bounds.left, e.clientY - bounds.top);
        actions.gesture();
        clearTimeout(settled);
        settled = window.setTimeout(actions.finish, 140);
      },
      { passive: false },
    );
  }
  canvas.onlostpointercapture = up;
  window.addEventListener("blur", reset);
  document.addEventListener("visibilitychange", reset);
  window.addEventListener("keydown", (event) => {
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.isComposing ||
      document.querySelector("dialog[open]")
    )
      return;
    if (
      event.target instanceof HTMLElement &&
      event.target.matches("input,select,textarea,[contenteditable]")
    )
      return;
    const key = event.key.toLowerCase();
    const command: Record<string, string> = {
      home: "overview",
      "0": "overview",
      "1": "overview",
      "2": "plan",
      "3": "lake",
      "4": "district",
      l: "labels",
      n: "north",
      t: "trees",
      h: "clean",
      g: "point",
      p: "capture",
      b: "color",
      w: "white",
      "/": "browse",
      "?": "help",
      escape: "escape",
      "[": "previous",
      "]": "next",
      "=": "plus",
      "+": "plus",
      "-": "minus",
    };
    if (key.startsWith("arrow")) {
      const dx = Number(key === "arrowright") - Number(key === "arrowleft");
      const dy = Number(key === "arrowup") - Number(key === "arrowdown");
      if (actions.nudge(dx, -dy)) {
        event.preventDefault();
        return;
      }
      if (event.shiftKey) lens.adjust(1, 0, 0, dx * 24, -dy * 24);
      else lens.orbit((dx * Math.PI) / 18, (dy * Math.PI) / 36);
      actions.gesture();
      actions.finish();
    } else if (Object.hasOwn(command, key)) {
      if (!event.repeat || ["-", "+", "="].includes(key)) actions.command(command[key]!);
    } else return;
    event.preventDefault();
  });
}
