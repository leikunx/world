import * as T from "three";
import { lobby, type Office, type Station } from "./offices";
import type { Level } from "./levels";
import { assignment, deskNames } from "./jobs";
import { reviewed } from "./logbook";
import type { Pose } from "../geography";

const pages = ["任务", "笔记", "日程", "客流"] as const;
export type PageName = (typeof pages)[number];

// The monitor lives in the same coordinate frame as the chair and keyboard.
// Only the occupied desk needs a live texture. The pose stays on its last
// clear patch, while the eyes ease into and out of the actual seat.
export function workstation(
  scene: T.Scene,
  p: Pose,
  office: Office,
  level: Level,
  s: Station,
  canvas: HTMLCanvasElement,
  refresh: () => void,
) {
  const [x, z] = lobby(office, s.u, s.v - 0.14);
  const screen = document.createElement("canvas");
  screen.width = 1200;
  screen.height = 660;
  const c = screen.getContext("2d")!;
  const map = new T.CanvasTexture(screen);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const geometry = new T.PlaneGeometry(0.92, 0.502);
  const material = new T.MeshBasicMaterial({ map, toneMapped: false });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = office.name + " · " + level.label + " · " + s.id;
  mesh.position.set(x, level.height + 1.298, z);
  mesh.rotation.y = -office.angle;
  scene.add(mesh);
  const { job, values, landmark, feature, line } = assignment(level, s);
  const controls = document.createElement("div");
  controls.id = "computer-tools";
  controls.role = "group";
  controls.ariaLabel = "查看电脑内容";
  const readout = document.createElement("output");
  readout.id = "screen-text";
  readout.setAttribute("aria-live", "polite");
  readout.setAttribute("aria-atomic", "true");
  document.body.append(controls, readout);
  const tabs = pages.map((page) => {
    const button = document.createElement("button");
    button.dataset.screen = page;
    button.textContent = page;
    button.onclick = () => select(page);
    controls.append(button);
    return button;
  });
  // Keep the perspective monitor as the default. A larger text view also
  // works on phones where the monitor takes only part of the display.
  const enlarge = document.createElement("button");
  enlarge.id = "enlarge";
  enlarge.textContent = "大字";
  enlarge.setAttribute("aria-controls", readout.id);
  enlarge.setAttribute("aria-pressed", "false");
  enlarge.onclick = () => {
    const large = readout.toggleAttribute("data-large");
    enlarge.setAttribute("aria-pressed", String(large));
    readout.tabIndex = large ? 0 : -1;
    readout.scrollTop = 0;
  };
  const close = document.createElement("button");
  close.id = "stand";
  close.textContent = "起身";
  controls.append(enlarge, close);
  let state: "ready" | "doing" | "retry" | "done" = "ready";
  let page: PageName = "任务";
  let phase = 0,
    leaving = false;
  const ink = "#edf8f7",
    muted = "#b5d2d9";
  const { color } = job;
  const fill = (x: number, y: number, w: number, h: number, tint: string) => {
    c.fillStyle = tint;
    c.fillRect(x, y, w, h);
  };
  const lines: string[] = [];
  function paint(
    value: string,
    x: number,
    y: number,
    size: number,
    tint: string = ink,
    max = 1100,
    weight = 550,
  ) {
    c.fillStyle = tint;
    c.font = weight + " " + size + "px -apple-system,'PingFang SC',sans-serif";
    c.fillText(value, x, y, max);
  }
  function text(...args: Parameters<typeof paint>) {
    paint(...args);
    lines.push(args[0]);
  }
  function row(i: number, tag: string, value: string) {
    const top = 285 + i * 105;
    fill(46, top, 1106, 89, "#1c3949");
    paint(tag, 73, top + 60, 42, color, 212);
    paint(value, 298, top + 60, 43, ink, 818);
    lines.push(tag + "　" + value);
  }
  function render() {
    lines.length = 0;
    fill(0, 0, 1200, 660, "#102531");
    fill(0, 0, 1200, 94, "#1b3948");
    for (let i = 0; i < 4; i++)
      fill(
        41 + (i % 2) * 27,
        22 + Math.floor(i / 2) * 27,
        24,
        24,
        ["#f35325", "#81bc06", "#05a6f0", "#ffba08"][i]!,
      );
    text(
      office.name + "   /   " + level.label + "  ·  " + s.id + " 座",
      124,
      63,
      41,
      ink,
      600,
      650,
    );
    text("模拟工作台   /   " + deskNames[s.id], 743, 62, 36, muted, 423);
    pages.forEach((item, i) => {
      const selected = item === page;
      fill(44 + i * 281, 114, 266, 77, selected ? color : "#224353");
      paint(item, 127 + i * 281, 168, 44, selected ? "#123241" : ink, 130, 650);
    });
    text(
      page === "任务"
        ? job.title
        : page === "笔记"
          ? "苏州漫游笔记"
          : page === "日程"
            ? "今天的安排"
            : "分时到访人数  ·  示例数据",
      48,
      260,
      48,
      color,
      1083,
      690,
    );
    if (page === "日程") {
      row(0, "09:00", level.name + "集合");
      row(1, "10:30", "核对" + deskNames[s.id] + "资料");
      row(2, "15:00", level.label + "  ·  " + s.id + " 座分享记录");
    } else if (page === "笔记") {
      text(landmark + "   /   " + feature, 49, 345, 47, ink);
      text(level.note, 50, 422, 42, muted);
      text("地铁 2 号线   ·   桑田岛方向", 49, 511, 40, color);
      text(line.join(" › "), 49, 578, 44, ink);
    } else if (page === "客流") {
      for (const [i, v] of values.entries()) {
        const a = 103 + i * 217,
          h = v * 8;
        fill(a, 535 - h, 129, h, v === Math.max(...values) ? color : "#427a91");
        paint(String(v) + " 人", a + 9, 520 - h, 40, ink, 128);
        paint(9 + i + " 时", a + 19, 593, 40, muted);
        // Bars have varying heights. Keep their labels paired in time order.
        lines.push(9 + i + " 时　" + v + " 人");
      }
    } else if (state === "done") {
      text("✓  校对完成", 49, 397, 69, ink, 817, 680);
      text("可继续浏览电脑内容，或起身换座。", 50, 523, 45, muted);
    } else if (state === "ready") {
      text("欢迎来到" + level.name, 49, 369, 55, ink);
      text(
        reviewed(office.id, level.floor, s.id)
          ? "这个工位已完成校对，可再次体验。"
          : "打开任务或翻阅今天的工作资料。",
        50,
        457,
        43,
        muted,
      );
      fill(50, 500, 388, 93, color);
      text("开始工作   ›", 101, 564, 47, "#112f3c", 292, 650);
    } else {
      text(job.prompt, 49, 349, 49);
      for (const [i, choice] of job.choices.entries()) {
        fill(46 + i * 566, 390, 538, 109, "#234456");
        paint(String(i + 1), 75 + i * 566, 463, 47, color);
        paint(choice, 135 + i * 566, 464, 46, ink, 428);
        lines.push(i + 1 + ". " + choice);
      }
      text(
        state === "retry" ? job.note : "选择一项完成校对。",
        49,
        588,
        44,
        state === "retry" ? "#ffce8b" : muted,
      );
    }
    fill(0, 645, 1200, 15, color);
    map.needsUpdate = true;
    readout.textContent = lines.join("\n");
    readout.scrollTop = 0;
    tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(pages[i] === page)));
    canvas.dataset.screen = page;
  }
  function select(next: PageName) {
    if (leaving) return;
    page = next;
    render();
    refresh();
  }
  render();
  const begin = { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch };
  const rotation = Math.atan2(
    Math.sin(office.angle - begin.yaw),
    Math.cos(office.angle - begin.yaw),
  );
  const cast = new T.Raycaster();
  let view: T.PerspectiveCamera | undefined;
  function tap(event: PointerEvent) {
    if (!view || phase < 1 || leaving || event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    const pointer = new T.Vector2(
      (2 * (event.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (event.clientY - rect.top)) / rect.height,
    );
    cast.setFromCamera(pointer, view);
    const uv = cast.intersectObject(mesh)[0]?.uv;
    if (!uv) return;
    const u = uv.x * 1200,
      v = (1 - uv.y) * 660;
    if (v >= 102 && v < 205) {
      const index = Math.floor((u - 40) / 281);
      if (pages[index]) select(pages[index]!);
    } else if (page === "任务") {
      if (state === "ready" && v >= 485 && v < 614 && u < 452)
        document.getElementById("trip-action")?.click();
      if ((state === "doing" || state === "retry") && v > 376 && v < 523)
        document.getElementById(u < 600 ? "trip-action" : "trip-other")?.click();
    }
  }
  canvas.addEventListener("pointerup", tap);
  return {
    office,
    level,
    station: s,
    job,
    close,
    get page() {
      return page;
    },
    shift(by: number) {
      select(pages[(pages.indexOf(page) + by + pages.length) % pages.length]!);
    },
    home() {
      select("任务");
    },
    get state() {
      return state;
    },
    get leaving() {
      return leaving;
    },
    get moving() {
      return leaving || phase < 1;
    },
    get ended() {
      return leaving && phase <= 0;
    },
    move(dt: number) {
      phase = T.MathUtils.clamp(phase + (leaving ? -1 : 1) * dt * 1.93, 0, 1);
      p.yaw = begin.yaw;
      p.pitch = begin.pitch;
    },
    sit(camera: T.PerspectiveCamera) {
      view = camera;
      const k = phase * phase * (3 - 2 * phase);
      const tan = Math.tan((camera.fov * Math.PI) / 360);
      const d = Math.max(0.73, 0.92 / (1.79 * tan * camera.aspect), 0.502 / (1.05 * tan));
      const [eyeX, eyeZ] = lobby(office, s.u, s.v - 0.14 + d);
      const y = level.height;
      camera.position.set(
        T.MathUtils.lerp(begin.x, eyeX, k),
        y + T.MathUtils.lerp(1.61, 1.382, k),
        T.MathUtils.lerp(begin.z, eyeZ, k),
      );
      camera.rotation.set(
        T.MathUtils.lerp(begin.pitch, -Math.atan2(0.084, d), k),
        -(begin.yaw + k * rotation),
        0,
        "YXZ",
      );
    },
    start() {
      if (state !== "ready") return;
      state = "doing";
      page = "任务";
      render();
    },
    choose(n: number) {
      if (page !== "任务" || (state !== "doing" && state !== "retry")) return false;
      state = n === job.answer ? "done" : "retry";
      render();
      return state === "done";
    },
    leave() {
      leaving = true;
      controls.hidden = true;
      readout.hidden = true;
    },
    dispose() {
      canvas.removeEventListener("pointerup", tap);
      delete canvas.dataset.screen;
      readout.remove();
      controls.remove();
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
      map.dispose();
    },
  };
}
