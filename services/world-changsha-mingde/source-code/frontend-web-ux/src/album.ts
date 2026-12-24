import centers from "./plate-centers.json";
import { downloads, type Pack } from "./download";
import gate from "./assets/gate.webp?url&kit";
import library from "./assets/library.webp?url&kit";
import clock from "./assets/clock.webp?url&kit";
import gym from "./assets/gym.webp?url&kit";
import orthoGate from "./assets/ortho-gate.webp?url&kit";
import orthoLibrary from "./assets/ortho-library.webp?url&kit";
import orthoClock from "./assets/ortho-clock.webp?url&kit";
import orthoGym from "./assets/ortho-gym.webp?url&kit";

const packs: Record<string, Pack> = {
  gate,
  library,
  clock,
  gym,
  "ortho-gate": orthoGate,
  "ortho-library": orthoLibrary,
  "ortho-clock": orthoClock,
  "ortho-gym": orthoGym,
};
const images = new Map<string, Promise<string>>();
const down = downloads();
export async function drawing(id: string) {
  const pack = packs[id];
  if (!pack) throw Error("没有此图稿");
  if (!images.has(id)) {
    images.set(
      id,
      down
        .get(pack)
        .then((data) => URL.createObjectURL(new Blob([data], { type: "image/webp" })))
        .catch((error) => {
          images.delete(id);
          throw error;
        }),
    );
  }
  return images.get(id)!;
}

// Full sheets include generous space between elevations. A centred tap or
// keyboard zoom should reveal the facade, even on a small portrait display.
// Other taps retain the exact point of interest (including the scale block).
export function inspectSheet(
  frame: HTMLElement,
  img: HTMLImageElement,
  id: string,
  model: boolean,
) {
  img.tabIndex = 0;
  img.draggable = false;
  img.setAttribute("role", "button");
  img.setAttribute("aria-pressed", "false");
  const front = model ? centers[id as keyof typeof centers] : undefined;

  // Keep the inspected point in sheet coordinates. Rotating a phone changes
  // both the viewport and the scale of the image inside it.
  let focusX = 0.5,
    focusY = 0.5,
    width = 0,
    height = 0;
  function center() {
    if (!frame.isConnected) return resize.disconnect();
    width = frame.clientWidth;
    height = frame.clientHeight;
    frame.scrollTo(img.clientWidth * focusX - width / 2, img.clientHeight * focusY - height / 2);
  }
  const resize = new ResizeObserver(center);
  frame.onscroll = () => {
    if (
      !frame.classList.contains("zoom") ||
      width !== frame.clientWidth ||
      height !== frame.clientHeight
    )
      return;
    focusX = (frame.scrollLeft + width / 2) / img.clientWidth;
    focusY = (frame.scrollTop + height / 2) / img.clientHeight;
  };

  function zoom(x = 0.5, y = 0.5) {
    const on = frame.classList.toggle("zoom");
    img.setAttribute("aria-pressed", String(on));
    if (!on) {
      resize.disconnect();
      img.style.width = "";
      frame.scrollTo(0, 0);
      return;
    }
    if (front && Math.abs(x - 0.5) < 0.065 && Math.abs(y - 0.5) < 0.08) {
      x = front.x / img.naturalWidth;
      y = front.y / img.naturalHeight;
    }
    img.style.width = "min(320%, " + img.naturalWidth + "px)";
    focusX = x;
    focusY = y;
    center();
    resize.observe(frame);
  }

  // Touch devices pan natively. Desktop drags use pointer capture to keep
  // the same motion outside the frame, without triggering a zoom on release.
  let start: { x: number; y: number; left: number; top: number } | undefined;
  let dragged = false;
  img.onpointerdown = (e) => {
    dragged = false;
    if (e.pointerType === "touch" || e.button !== 0 || !frame.classList.contains("zoom")) return;
    img.setPointerCapture(e.pointerId);
    start = { x: e.clientX, y: e.clientY, left: frame.scrollLeft, top: frame.scrollTop };
  };
  img.onpointermove = (e) => {
    if (!start) return;
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y;
    if (!dragged && Math.hypot(dx, dy) < 4) return;
    dragged = true;
    frame.scrollTo(start.left - dx, start.top - dy);
  };
  img.onlostpointercapture =
    img.onpointercancel =
    img.onpointerup =
      () => {
        start = undefined;
      };
  img.onclick = (e) => {
    if (dragged) return;
    if (!e.detail) return zoom();
    const r = img.getBoundingClientRect();
    zoom((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  };
  img.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!e.repeat) zoom();
    } else if (frame.classList.contains("zoom") && e.key.startsWith("Arrow")) {
      e.preventDefault();
      const x = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
      const y = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
      frame.scrollBy(64 * x, 64 * y);
    }
  };
}
