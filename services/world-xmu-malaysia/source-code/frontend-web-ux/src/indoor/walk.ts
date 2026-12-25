import type { RoomInfo } from "./catalogue";
import type { Layout } from "./layout";
import { advance, entryPose, restorePose, turn } from "./motion";
import { roomView } from "./view";
import { panelStyles } from "../hud";
import css from "./walk.css?inline";

panelStyles(css);

export function explore(info: RoomInfo, room: Layout) {
  if (document.getElementById("inside")) return;
  const back = location.hash.startsWith("#room=") ? "" : location.hash;
  const key = "world-xmu-malaysia.v1.room." + room.id;
  const cameraNames: Record<string, string> = {
    "090": "医学书架视角",
    "094": "圆桌视角",
    "096": "咨询台视角",
    "097": "架间视角",
    "135": "诊桌视角",
    "167": "临湖视角",
    "177": "休息吧视角",
    "199": "前厅视角",
    "201": "一号卧室",
  };
  const alternate = room.alternateEntries;
  const count = alternate?.length ? alternate.length + 1 : room.stations.length;
  const viewName = cameraNames[room.id] ?? "桌面视角";
  const dialog = document.createElement("dialog");
  dialog.id = "inside";
  dialog.setAttribute("aria-labelledby", "inside-title");
  dialog.dataset.room = room.id;
  dialog.innerHTML = `
  <canvas aria-label="室内三维场景" tabindex="0"></canvas>
  <header>
    <button type="button" class="inside-leave" aria-label="退出室内漫游" autofocus>‹<span>返回</span></button>
    <div><small>${info.section}　/　局部</small><h2 id="inside-title">${info.name}</h2></div>
    <button type="button" class="inside-reset" title="回到起点（R）">回到起点</button>
    ${room.walkStart && room.stations.length ? '<button type="button" class="inside-camera" aria-pressed="false"></button>' : ""}
    ${alternate?.length ? '<button type="button" class="inside-next" title="切换步行起点">换位置</button>' : count > 1 ? '<button type="button" class="inside-next" title="切换参考位置">换视角</button>' : ""}
  </header>
  <div class="inside-note" role="status"></div>
  <div class="inside-move" role="group" aria-label="移动摇杆"><span></span></div>
  <aside><span>WASD 移动　方向键转向</span><span>左侧摇杆移动　拖动画面转向</span></aside>
  `;
  const one = <T extends HTMLElement>(q: string) => dialog.querySelector<T>(q)!;
  const canvas = one<HTMLCanvasElement>("canvas");
  const control = one(".inside-move");
  const handle = one(".inside-move span");
  const note = one(".inside-note");
  let seen = 0;
  const poseButton = one<HTMLButtonElement>(".inside-camera");
  if (poseButton) poseButton.textContent = viewName;
  const arrival = (index: number) => entryPose(room, index, window.innerWidth, window.innerHeight);
  let pose = arrival(0);
  // Optical viewpoint only. Never replace the walking position or commit
  // a tripod position to sessionStorage, even when the tab loses focus.
  let tripod: typeof pose | undefined;
  let needsSave = false,
    allowSave = true;
  try {
    const state = sessionStorage.getItem(key);
    const restored = restorePose(room, state);
    if (restored) {
      pose = restored;
      const index = JSON.parse(state!).station;
      if (Number.isInteger(index) && index >= 0 && index < count) seen = index;
    }
  } catch {
    allowSave = false;
  }
  let notice: number | undefined;
  function tell(message: string, permanent = false) {
    if (notice !== undefined) clearTimeout(notice);
    note.hidden = false;
    note.textContent = message;
    if (!permanent)
      notice = window.setTimeout(() => {
        note.hidden = true;
      }, 4400);
  }
  function save() {
    if (!needsSave || !allowSave) return;
    needsSave = false;
    try {
      sessionStorage.setItem(key, JSON.stringify({ id: room.id, station: seen, ...pose }));
    } catch {
      allowSave = false;
      tell("当前标签页无法保存室内位置");
    }
  }
  document.body.append(dialog);
  dialog.showModal();
  let view: ReturnType<typeof roomView>;
  try {
    view = roomView(canvas, room);
    view.resize();
    view.draw(pose, room.walkingEyeHeight);
  } catch (e) {
    dialog.close();
    dialog.remove();
    throw e;
  }
  history.replaceState(history.state, "", "#room=" + room.id);
  dialog.dataset.ready = "yes";
  const held = new Set<string>();
  const is = (code: string) => Number(held.has(code));
  let last = 0,
    pending = 0,
    stick = -1,
    finger = -1,
    px = 0,
    py = 0,
    dx = 0,
    dy = 0,
    done = false;
  let broken = false,
    dirty = false;
  function redraw() {
    if (done || document.hidden || broken) return;
    if (!pending) {
      last = performance.now();
      pending = requestAnimationFrame(frame);
    }
  }
  function frame(now: number) {
    pending = 0;
    if (done || document.hidden || broken) return;
    const dt = Math.max(0, Math.min(0.12, (now - last) * 0.001));
    last = now;
    const forward = is("KeyW") - is("KeyS") - dy,
      side = is("KeyD") - is("KeyA") + dx;
    const spin = is("ArrowLeft") - is("ArrowRight"),
      lift = is("ArrowUp") - is("ArrowDown");
    if (tripod && (forward || side)) setTripod(false);
    const moved = advance(room, pose, forward, side, dt, !!(is("ShiftLeft") || is("ShiftRight")));
    if (spin || lift) turn(tripod ?? pose, spin * dt * 1.91, lift * dt * 1.51);
    if (moved || spin || lift) {
      dirty = true;
      if (!tripod) needsSave = true;
    }
    if (dirty) {
      view.draw(tripod ?? pose, tripod ? room.eyeHeight : room.walkingEyeHeight);
      dirty = false;
    }
    if (spin || lift || moved || (!dt && (side || forward))) pending = requestAnimationFrame(frame);
    else save();
  }
  function setTripod(enabled: boolean) {
    if (!poseButton) return;
    tripod = enabled ? { ...room.stations[0]! } : undefined;
    poseButton.setAttribute("aria-pressed", String(enabled));
    poseButton.textContent = enabled ? "返回步行" : viewName;
    dirty = true;
    tell(enabled ? viewName + "。拖动可环视，移动会回到原来的步行位置。" : "已回到步行位置");
  }
  if (poseButton)
    poseButton.onclick = () => {
      setTripod(!tripod);
      canvas.focus({ preventScroll: true });
      redraw();
    };
  function reset(index: number) {
    if (tripod) setTripod(false);
    pose = arrival(index);
    seen = index;
    dirty = needsSave = true;
    redraw();
    tell(
      alternate?.length
        ? index === 0
          ? info.note
          : "已切换到" + alternate[index - 1]!.name + "，这里与店内隔着玻璃。"
        : count > 1
          ? "观察位置 " + (seen + 1) + " / " + room.stations.length
          : info.note,
    );
  }
  one(".inside-reset").onclick = () => reset(0);
  const next = one(".inside-next");
  if (next)
    next.onclick = () => {
      const index = ((tripod ? 0 : seen) + 1) % count;
      if (index === 0 && poseButton) {
        // Look into the other bay without dropping the saved position.
        setTripod(true);
        tell("观察位置 1 / " + room.stations.length);
        redraw();
      } else reset(index);
    };
  one(".inside-leave").onclick = () => dialog.close();
  // Safari can return focus to the body when a control is hidden. While
  // the modal is topmost the campus must not see indoor movement or Escape.
  canvas.focus({ preventScroll: true });
  function keyDown(e: KeyboardEvent) {
    if (!dialog.open) return;
    e.stopPropagation();
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (!e.repeat) dialog.close();
      return;
    }
    if (e.code === "KeyR" && !e.repeat) {
      reset(0);
      return;
    }
    if (!/^(Key[WASD]|Arrow(Left|Right|Up|Down)|Shift(Left|Right))$/.test(e.code)) return;
    e.preventDefault();
    if (!e.repeat) {
      held.add(e.code);
      redraw();
    }
  }
  function keyUp(e: KeyboardEvent) {
    if (!dialog.open) return;
    e.stopPropagation();
    if (held.delete(e.code)) redraw();
  }
  function move(e: PointerEvent) {
    if (e.pointerId !== stick) return;
    const box = control.getBoundingClientRect();
    const x = e.clientX - (box.left + box.width * 0.5),
      y = e.clientY - (box.top + box.height * 0.5);
    const size = box.width * 0.32,
      length = Math.max(size, Math.hypot(x, y));
    dx = x / length;
    dy = y / length;
    if (Math.hypot(x, y) < 4) dx = dy = 0;
    handle.style.transform = `translate(${dx * size}px,${dy * size}px)`;
    redraw();
  }
  control.onpointerdown = (e) => {
    if (stick !== -1 || e.button !== 0) return;
    stick = e.pointerId;
    control.setPointerCapture(e.pointerId);
    move(e);
  };
  control.onpointermove = move;
  function release() {
    dx = dy = 0;
    stick = -1;
    handle.style.transform = "";
  }
  control.onpointerup =
    control.onpointercancel =
    control.onlostpointercapture =
      (e) => {
        if (stick === e.pointerId) {
          release();
          redraw();
        }
      };
  canvas.onpointerdown = (e) => {
    if (finger !== -1 || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    finger = e.pointerId;
    px = e.clientX;
    py = e.clientY;
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== finger) return;
    const gain = e.pointerType === "mouse" ? 0.0045 : 0.0054;
    turn(tripod ?? pose, (px - e.clientX) * gain, (py - e.clientY) * gain);
    px = e.clientX;
    py = e.clientY;
    dirty = true;
    if (!tripod) needsSave = true;
    redraw();
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => {
        if (e.pointerId === finger) finger = -1;
      };
  const events = new AbortController();
  const signal = events.signal;
  document.addEventListener("keydown", keyDown, { signal });
  document.addEventListener("keyup", keyUp, { signal });
  function suspend() {
    held.clear();
    release();
    finger = -1;
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    save();
  }
  function resume() {
    if (!document.hidden && !done && !broken) {
      view.resize();
      dirty = true;
      redraw();
    }
  }
  window.addEventListener("blur", suspend, { signal });
  window.addEventListener("focus", resume, { signal });
  window.addEventListener("pagehide", suspend, { signal });
  window.addEventListener("pageshow", resume, { signal });
  document.addEventListener("visibilitychange", () => (document.hidden ? suspend() : resume()), {
    signal,
  });
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      broken = true;
      suspend();
      tell("画面暂停，可返回后重新进入。", true);
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      broken = false;
      resume();
      tell(info.note);
    },
    { signal },
  );
  const observer = new ResizeObserver(resume);
  observer.observe(canvas);
  dialog.onclose = () => {
    done = true;
    events.abort();
    observer.disconnect();
    suspend();
    clearTimeout(notice);
    view.dispose();
    dialog.remove();
    if (location.hash === "#room=" + room.id)
      history.replaceState(history.state, "", location.pathname + location.search + back);
  };
  tell(allowSave ? info.note : "当前标签页无法保存室内位置");
}
