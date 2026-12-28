import type { Game } from "./game";
import { createHaiyunLap, type HaiyunLapResult } from "./haiyun-lap";
import type { Input } from "./hud";
import "./haiyun-lap-hud.css";

const invalidHints = {
  "off-track": "跑出了跑道，本圈未计入",
  vehicle: "请全程步行或跑步，本圈未计入",
  backtrack: "请沿同一方向跑完一圈，本圈未计入",
  relocated: "位置已切换，本圈未计入",
} as const;

function lapTime(elapsedMs: number) {
  const hundredths = Math.floor(elapsedMs / 10);
  const digits = (value: number) => String(value).padStart(2, "0");
  const minutes = digits(Math.floor(hundredths / 6000));
  const seconds = digits(Math.floor(hundredths / 100) % 60);
  return `${minutes}:${seconds}.${digits(hundredths % 100)}`;
}

function lapDifference(deltaMs: number | undefined) {
  if (deltaMs === undefined) return "首圈已记录";
  if (Math.abs(deltaMs) < 5) return "和上圈用时相同";
  return `比上圈${deltaMs < 0 ? "快" : "慢"} ${(Math.abs(deltaMs) / 1000).toFixed(2)} 秒`;
}

export function createHaiyunLapHud(
  game: Game,
  input: Input,
  wake: () => void,
  capture: (result: HaiyunLapResult) => Promise<boolean> | boolean,
) {
  const lap = createHaiyunLap(game);
  const panel = document.createElement("div");
  panel.id = "haiyunLap";
  panel.hidden = true;
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "海韵北区田径场游戏计时");
  panel.innerHTML = `
    <span id="haiyunLapStatus" role="status"></span>
    <span id="haiyunLapElapsed" role="timer" aria-label="本圈用时" hidden></span>
    <progress id="haiyunLapProgress" aria-label="本圈进度" max="1" hidden></progress>
    <span id="haiyunLapDelta" hidden></span>
    <button id="haiyunLapStart" type="button" aria-keyshortcuts="E" hidden>开始计时</button>
    <button id="haiyunLapCancel" type="button" hidden>取消本圈</button>
    <button id="haiyunLapPhoto" type="button" hidden>保存纪念照</button>`;
  document.getElementById("hud")!.append(panel);
  const status = panel.querySelector<HTMLSpanElement>("#haiyunLapStatus")!;
  const elapsed = panel.querySelector<HTMLSpanElement>("#haiyunLapElapsed")!;
  const progress = panel.querySelector<HTMLProgressElement>("#haiyunLapProgress")!;
  const difference = panel.querySelector<HTMLSpanElement>("#haiyunLapDelta")!;
  const start = panel.querySelector<HTMLButtonElement>("#haiyunLapStart")!;
  const cancel = panel.querySelector<HTMLButtonElement>("#haiyunLapCancel")!;
  const photo = panel.querySelector<HTMLButtonElement>("#haiyunLapPhoto")!;
  let enabled = false;
  let saving = false;

  function controlsAvailable() {
    return enabled && !document.hidden && !document.querySelector("dialog[open]");
  }

  function refresh() {
    const { phase } = lap;
    const running = phase === "running";
    const ready = enabled && lap.canStart();
    const visible = (ready || running) && controlsAvailable();
    if (panel.hidden === visible) panel.hidden = !visible;
    if (!visible) return;
    if (panel.dataset.phase !== phase) panel.dataset.phase = phase;
    const result = phase === "complete" ? lap.result : undefined;
    let detail = "游戏计时 · 当前位置为起点";
    if (running) detail = "沿跑道跑一整圈，回到起点";
    else if (result) detail = "一圈完成";
    else if (lap.reason) detail = invalidHints[lap.reason];
    if (status.textContent !== detail) status.textContent = detail;
    start.hidden = !ready || running;
    start.disabled = saving;
    cancel.hidden = !running;
    photo.hidden = !result;
    photo.disabled = saving;
    const photoLabel = saving ? "正在保存…" : "保存纪念照";
    if (photo.textContent !== photoLabel) photo.textContent = photoLabel;
    progress.hidden = !running;
    elapsed.hidden = !(running || result);
    difference.hidden = !result;
    if (running || result) {
      const time = lapTime(result?.elapsedMs ?? lap.elapsedMs);
      if (elapsed.textContent !== time) elapsed.textContent = time;
    }
    if (running && progress.value !== lap.progress) progress.value = lap.progress;
    if (result) {
      const delta = lapDifference(result.deltaMs);
      if (difference.textContent !== delta) difference.textContent = delta;
    }
  }

  function changed() {
    refresh();
    wake();
  }

  function cancelRun() {
    document.removeEventListener("visibilitychange", cancelIfHidden);
    if (lap.phase === "running") lap.cancel();
  }

  function cancelIfHidden() {
    if (!document.hidden) return;
    cancelRun();
    changed();
  }

  function interact() {
    if (lap.phase === "running" || saving || !controlsAvailable() || !lap.canStart()) return false;
    input.pauseVisit();
    if (!lap.start(performance.now())) return false;
    document.addEventListener("visibilitychange", cancelIfHidden);
    changed();
    return true;
  }

  async function savePhoto() {
    const result = lap.phase === "complete" ? lap.result : undefined;
    if (!result || saving || !controlsAvailable() || !lap.canStart()) return;
    saving = true;
    changed();
    try {
      if (!(await capture(result))) input.notify("暂时无法保存纪念照，请重试");
    } catch {
      input.notify("暂时无法保存纪念照，请重试");
    } finally {
      saving = false;
      changed();
    }
  }

  start.onclick = interact;
  cancel.onclick = () => {
    cancelRun();
    changed();
  };
  photo.onclick = () => void savePhoto();

  return {
    update(nowMs: number, available: boolean) {
      enabled = available;
      const previousPhase = lap.phase;
      if (!enabled || document.hidden) cancelRun();
      else if (previousPhase === "running") lap.update(nowMs);
      if (previousPhase === "running" && lap.phase !== "running") {
        document.removeEventListener("visibilitychange", cancelIfHidden);
        if (lap.reason) input.notify(invalidHints[lap.reason]);
      }
      refresh();
    },
    interact,
    key(event: KeyboardEvent) {
      if (event.code !== "KeyE" || event.repeat || !interact()) return false;
      event.preventDefault();
      return true;
    },
    reset() {
      enabled = false;
      cancelRun();
      changed();
    },
    get active() {
      return lap.phase === "running";
    },
  };
}
