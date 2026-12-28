import "./furong-water.css";
import { createFurongWater } from "./furong-water";
import type { Game } from "./game";

type Options = { clearInput: () => void; wake?: () => void };

export function createFurongWaterHud(game: Game, options: Options) {
  const water = createFurongWater(game);
  const panel = document.createElement("div");
  panel.id = "furongWater";
  panel.hidden = true;
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "芙蓉6超市与隧道歇脚");

  const status = document.createElement("span");
  status.id = "furongWaterStatus";
  status.setAttribute("role", "status");
  const action = document.createElement("button");
  action.id = "furongWaterAction";
  action.type = "button";
  action.setAttribute("aria-keyshortcuts", "E");
  const stand = document.createElement("button");
  stand.id = "furongWaterLeave";
  stand.type = "button";
  stand.textContent = "起身";
  stand.setAttribute("aria-keyshortcuts", "Escape");
  panel.append(status, action, stand);
  document.getElementById("hud")!.append(panel);

  let enabled = false;
  function refresh(available: boolean, dt = 0) {
    enabled = available && !document.hidden;
    water.update(enabled ? dt : 0);
    const offer = enabled ? water.offer() : undefined;
    panel.hidden = !offer || !!document.querySelector("dialog[open]");
    if (panel.dataset.phase !== water.phase) panel.dataset.phase = water.phase;
    if (panel.hidden) return;
    const label = offer?.label ?? "";
    const detail = offer?.detail ?? "";
    action.hidden = !label;
    stand.hidden = !water.chair;
    if (action.textContent !== label) action.textContent = label;
    if (status.textContent !== detail) status.textContent = detail;
  }

  function canInteract() {
    return enabled && !panel.hidden && !document.hidden && !document.querySelector("dialog[open]");
  }

  function changed() {
    options.clearInput();
    refresh(enabled);
    options.wake?.();
  }

  function interact() {
    if (!canInteract() || !water.interact()) return false;
    changed();
    return true;
  }

  function leave() {
    if (!canInteract() || !water.leave()) return false;
    changed();
    return true;
  }

  function key(event: KeyboardEvent) {
    if (!canInteract()) return false;
    if (event.code === "Escape" && water.chair) {
      event.preventDefault();
      if (!event.repeat) leave();
      return true;
    }
    if (event.code !== "KeyE" || action.hidden) return false;
    event.preventDefault();
    if (!event.repeat) interact();
    return true;
  }

  action.onclick = interact;
  stand.onclick = leave;
  return {
    get active() {
      return !!water.chair;
    },
    get chair() {
      return water.chair;
    },
    get held() {
      return water.held;
    },
    get drinkProgress() {
      return water.drinkProgress;
    },
    refresh,
    interact,
    key,
    leave,
  };
}
