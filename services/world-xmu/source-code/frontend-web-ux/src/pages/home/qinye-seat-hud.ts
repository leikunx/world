import type { Game } from "./game";
import { createQinyeSeating, type QinyeChair } from "./qinye-seat";

type Options = {
  chairs: readonly QinyeChair[];
  clearInput: () => void;
  takePhoto: () => void;
  wake?: () => void;
};

export function createQinyeSeatHud(game: Game, options: Options) {
  const seating = createQinyeSeating(game, options.chairs);
  const panel = document.createElement("div");
  panel.id = "qinyeSeat";
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "勤业餐厅弧廊座席");
  panel.style.cssText =
    "position:absolute;bottom:calc(var(--bottom) + 94px);left:50%;transform:translateX(-50%);display:flex;gap:6px;white-space:nowrap";
  function button(text: string, shortcut: string) {
    const control = document.createElement("button");
    control.type = "button";
    control.textContent = text;
    control.setAttribute("aria-keyshortcuts", shortcut);
    control.style.cssText =
      "min-height:44px;padding:0 14px;border:1px solid #fff4;border-radius:24px;background:#153447;color:#fff;touch-action:manipulation";
    return control;
  }
  const action = button("坐下", "E");
  const photo = button("校园取景", "P");
  panel.hidden = true;
  panel.append(action, photo);
  document.getElementById("hud")!.append(panel);
  let enabled = false;

  function refresh(available: boolean) {
    enabled = available;
    panel.hidden = !enabled || !seating.canPhotograph();
    const label = seating.chair() ? "起身" : "坐下";
    if (action.textContent !== label) action.textContent = label;
  }
  function canInteract() {
    return enabled && !document.hidden && !document.querySelector("dialog[open]");
  }
  function changed() {
    options.clearInput();
    refresh(enabled);
    options.wake?.();
  }
  function leave() {
    if (!seating.leave()) return false;
    changed();
    return true;
  }
  function interact() {
    if (!canInteract()) return false;
    if (seating.chair()) return leave();
    if (!seating.enter()) return false;
    changed();
    return true;
  }
  function picture() {
    if (!canInteract() || !seating.canPhotograph()) return false;
    options.takePhoto();
    return true;
  }
  function key(e: KeyboardEvent) {
    if (!canInteract()) return false;
    if (e.code === "KeyP" && !e.repeat && picture()) {
      e.preventDefault();
      return true;
    }
    if (!seating.chair() || (e.code !== "Escape" && e.code !== "KeyE")) return false;
    e.preventDefault();
    if (!e.repeat) leave();
    return true;
  }
  action.onclick = interact;
  photo.onclick = picture;
  return {
    get active() {
      return !!seating.chair();
    },
    get chair() {
      return seating.chair();
    },
    get canPhotograph() {
      return canInteract() && seating.canPhotograph();
    },
    refresh,
    interact,
    key,
    leave,
  };
}
