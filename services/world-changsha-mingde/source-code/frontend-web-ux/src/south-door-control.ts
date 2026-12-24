import { Vector3, type PerspectiveCamera } from "three";
import type { State } from "./navigation";
import { southDoor as door, southSide, southAcross, bySouth, gateSensor } from "./south-door";
import "./south-door.css";

const phaseNames = {
  open: "已开启",
  closed: "已关闭",
  opening: "开启中",
  closing: "关闭中",
  sensor: "感应回开",
};
export function southControl(
  canvas: HTMLCanvasElement,
  camera: PerspectiveCamera,
  st: State,
  enabled: () => boolean,
  start: () => void,
  toast: (text: string) => void,
) {
  const action = document.createElement("button");
  action.id = "south-door";
  action.type = "button";
  action.hidden = true;
  action.setAttribute("aria-keyshortcuts", "E");
  action.innerHTML =
    '<svg viewBox="0 0 30 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" aria-hidden="true"><path d="M2 21V4h3v17H2Zm23 0V4h3v17h-3ZM8 6l6 12V6L8 18Zm14 0-6 12V6l6 12ZM0 22h30"/></svg><span>南门铁帘<small></small></span><b></b><kbd>E</kbd><i aria-hidden="true"></i>';
  // Keep state separate from the action name. Some screen readers flatten
  // the descendants of a button that has its own accessible label.
  const announcement = document.createElement("span");
  announcement.id = "south-door-status";
  announcement.setAttribute("role", "status");
  announcement.setAttribute("aria-live", "polite");
  announcement.setAttribute("aria-atomic", "true");
  announcement.hidden = true;
  document.getElementById("overlay")!.append(action, announcement);
  const status = action.querySelector("small")!,
    label = action.querySelector("b")!;
  const visible = () => !st.flying && bySouth(st.x, st.z) && enabled();
  let last = "",
    progress = -1;
  function sync() {
    const show = visible();
    if (action.hidden === show) action.hidden = announcement.hidden = !show;
    if (!show) return;
    const phase = door.phase;
    const name = door.opening ? "关门" : "开门";
    const text = door.opening && !door.active && gateSensor(st) ? "请离开门轨" : phaseNames[phase];
    if (last !== text) {
      status.textContent = text;
      announcement.textContent =
        "南门铁帘" + phaseNames[phase] + (text === phaseNames[phase] ? "" : "，" + text);
      label.textContent = name;
      action.setAttribute("aria-label", door.opening ? "关闭南门铁帘" : "打开南门铁帘");
      action.dataset.phase = phase;
      last = text;
    }
    const percent = Math.round(door.openness * 100);
    if (progress !== percent) {
      action.style.setProperty("--open", String(percent / 100));
      action.dataset.open = String(percent);
      progress = percent;
    }
  }
  function press(request?: boolean) {
    if (!visible()) return;
    if (request === door.opening) {
      toast("南门铁帘" + phaseNames[door.phase]);
      return;
    }
    start();
    if (!door.toggle(st)) toast("门轨有人，请退到门内或门外再关门");
    sync();
  }
  action.addEventListener("click", () => press());
  // Consume E only on foot in range. Everywhere else the flight control owns it.
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.code !== "KeyE" || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || !visible())
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) press();
    },
    true,
  );

  // Each wall switch has a green open and a red close button.
  // Recognise short taps only, so a camera drag never operates the gate.
  const spot = new Vector3();
  let down: PointerEvent | undefined;
  canvas.addEventListener("pointerdown", (e) => {
    down = e.isPrimary && e.button === 0 && visible() ? e : undefined;
  });
  canvas.addEventListener("pointercancel", () => {
    down = undefined;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (down && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 7)
      down = undefined;
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!down || e.pointerId !== down.pointerId || !visible()) return;
    down = undefined;
    const eye = camera.position;
    const rect = canvas.getBoundingClientRect();
    spot
      .set(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
        0.5,
      )
      .unproject(camera);
    // Intersect the tap ray with the visible side of both switch panels.
    const v = southSide(eye.x, eye.z);
    if (Math.abs(v) <= 1.094) return;
    const t = (Math.sign(v) * 1.094 - v) / (southSide(spot.x, spot.z) - v);
    if (!Number.isFinite(t) || t <= 0) return;
    spot.lerpVectors(eye, spot, t);
    if (
      Math.abs(Math.abs(southAcross(spot.x, spot.z)) - 5.37) < 0.231 &&
      spot.y >= 1.065 &&
      spot.y <= 1.585
    )
      press(spot.y >= 1.332);
  });
  return sync;
}
