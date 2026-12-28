import type { Game } from "./game";
import { createHaiyunClassWalk } from "./haiyun-class-walk";
import type { HaiyunDoorId, HaiyunSeatId } from "./haiyun-classroom-seating";
import "./haiyun-class-walk-hud.css";

const doorNames: Record<HaiyunDoorId, string> = {
  stairs: "楼梯口",
  gallery: "连廊门",
};

const seatNames: Record<HaiyunSeatId, string> = {
  window: "靠窗座",
  aisle: "靠过道座",
};

const routeHints = {
  gate: "走斑马线过街，从岗亭旁进入海韵园校门。",
  teaching: "沿坡道前往海韵教学楼，从正门进入一楼。",
  room: "走中央楼梯上二楼，进入 202 教室。",
  seat: "走到靠窗或靠过道的座位旁坐下。",
};

const interruptionHints = {
  relocated: "位置已切换，挑战结束。可回到曾厝垵西路站重新开始。",
  vehicle: "步行已中断，挑战结束。可回到曾厝垵西路站重新开始。",
};

export function createHaiyunClassWalkHud(game: Game, wake: () => void) {
  let walk = createHaiyunClassWalk(game);
  const panel = document.createElement("section");
  panel.id = "haiyunClassWalk";
  panel.hidden = true;
  panel.setAttribute("aria-labelledby", "haiyunClassWalkTitle");
  panel.innerHTML = `
    <div class="haiyun-class-walk-copy">
      <strong id="haiyunClassWalkTitle">海韵 202 步行挑战</strong>
      <span id="haiyunClassWalkStatus" role="status"></span>
    </div>
    <button id="haiyunClassWalkStart" type="button" hidden>开始挑战</button>
    <button id="haiyunClassWalkCancel" type="button" hidden>取消挑战</button>
    <button id="haiyunClassWalkDismiss" type="button" hidden>关闭</button>`;
  document.getElementById("hud")!.append(panel);

  const status = panel.querySelector<HTMLSpanElement>("#haiyunClassWalkStatus")!;
  const start = panel.querySelector<HTMLButtonElement>("#haiyunClassWalkStart")!;
  const cancel = panel.querySelector<HTMLButtonElement>("#haiyunClassWalkCancel")!;
  const dismiss = panel.querySelector<HTMLButtonElement>("#haiyunClassWalkDismiss")!;
  let enabled = false;

  function active() {
    const { phase } = walk;
    return phase !== "idle" && phase !== "complete" && phase !== "cancelled";
  }

  function controlsAvailable() {
    return (
      enabled && !document.hidden && !document.querySelector("dialog[open], #compact:not([hidden])")
    );
  }

  function refresh() {
    const { phase, reason, entryDoor, exitDoor, seat } = walk;
    const running = active();
    const ready = enabled && !running && walk.canStart();
    const complete = phase === "complete";
    const interrupted = phase === "cancelled" && reason !== undefined;
    const visible = (ready || running || complete || interrupted) && controlsAvailable();
    if (panel.hidden === visible) panel.hidden = !visible;
    if (!visible) return;

    if (panel.dataset.phase !== phase) panel.dataset.phase = phase;
    if (start.hidden === ready) start.hidden = !ready;
    if (cancel.hidden === running) cancel.hidden = !running;
    const hasSummary = complete || interrupted;
    if (dismiss.hidden === hasSummary) dismiss.hidden = !hasSummary;

    let detail = "游戏挑战 · 从曾厝垵西路站步行到海韵教学楼 202。";
    if (phase === "complete" && entryDoor && seat && exitDoor) {
      detail = `挑战完成。从曾厝垵西路站经海韵园校门走到海韵教学楼，由${doorNames[entryDoor]}进入 202，坐在${seatNames[seat]}，从${doorNames[exitDoor]}离开。`;
    } else if (phase === "cancelled" && reason) {
      detail = interruptionHints[reason];
    } else if (phase === "exit" && entryDoor && seat) {
      const nextDoor = doorNames[entryDoor === "stairs" ? "gallery" : "stairs"];
      detail = `已坐到${seatNames[seat]}。${game.seated ? "起身后，" : ""}从${nextDoor}离开 202。`;
    } else if (phase === "gate" || phase === "teaching" || phase === "room" || phase === "seat") {
      detail = routeHints[phase];
    }
    if (status.textContent !== detail) status.textContent = detail;
  }

  function changed() {
    refresh();
    wake();
  }

  start.onclick = () => {
    if (controlsAvailable() && walk.start()) changed();
  };
  cancel.onclick = () => {
    if (!controlsAvailable() || !active()) return;
    walk.cancel();
    changed();
  };
  dismiss.onclick = () => {
    if (!controlsAvailable() || active()) return;
    walk = createHaiyunClassWalk(game);
    changed();
  };

  return {
    update(available: boolean) {
      enabled = available;
      if (active()) walk.update();
      refresh();
    },
    confirmSeat(id: HaiyunSeatId) {
      if (!walk.confirmSeat(id)) return false;
      changed();
      return true;
    },
    reset() {
      enabled = false;
      walk = createHaiyunClassWalk(game);
      changed();
    },
    get entryDoor() {
      return walk.entryDoor;
    },
    get phase() {
      return walk.phase;
    },
    get active() {
      return active();
    },
  };
}
