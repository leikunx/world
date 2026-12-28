import type { WalkTarget } from "./game";
import {
  createHaiyun202Seating,
  haiyun202Doors,
  haiyun202Seats,
  type HaiyunSeatId,
} from "./haiyun-classroom-seating";
import type { Input } from "./hud";
import { haiyun } from "./public-places";
import "./haiyun-202-hud.css";

const seats = [
  { id: "window", button: "Window", label: "靠窗" },
  { id: "aisle", button: "Aisle", label: "靠过道" },
] as const;

export function createHaiyun202Hud(input: Input, wake: () => void) {
  const game = input.g;
  const seating = createHaiyun202Seating(game);
  const hud = document.getElementById("hud")!;
  const panel = document.createElement("div");
  panel.id = "haiyun202Seats";
  panel.hidden = true;
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "202 教室座位");
  hud.append(panel);

  let enabled = false;

  function button(id: string, label: string, click: () => void) {
    const control = document.createElement("button");
    control.id = "haiyun202" + id;
    control.type = "button";
    control.textContent = label;
    control.hidden = true;
    control.onclick = click;
    panel.append(control);
    return control;
  }

  function inRoom() {
    if (seating.occupied()) return true;
    const { x, z } = game.player;
    const support = game.footSupport;
    return (
      game.walkingOnGround &&
      !game.falling &&
      support?.floor === 2 &&
      !support.deck.count &&
      game.walks?.roomAt(x, z, support.y)?.code === "202" &&
      game.areaAt(x, z)?.name === haiyun.title
    );
  }

  function allowed() {
    return (
      enabled &&
      !document.hidden &&
      !document.querySelector("dialog[open], #compact:not([hidden]), #viewfinder:not([hidden])") &&
      inRoom()
    );
  }

  function exitDoor() {
    const walk = input.classWalk;
    if (walk?.phase === "exit" && walk.entryDoor)
      return walk.entryDoor === "stairs" ? "gallery" : "stairs";
  }

  function route(target: WalkTarget) {
    input.followPoint(target, false);
    wake();
  }

  const choices = seats.map(({ id, button: suffix, label }) => ({
    id,
    label,
    element: button("Seat" + suffix, "找" + label + "座", () => {
      if (!allowed() || seating.occupied() || exitDoor()) return;
      if (seating.available() === id) sit(id);
      else route(haiyun202Seats[id].approach);
    }),
  }));
  const stand = button("Stand", "起身", () => {
    if (allowed()) leave();
  });
  stand.setAttribute("aria-keyshortcuts", "E Escape");
  const exit = button("Exit", "", () => {
    if (!allowed() || seating.occupied()) return;
    const door = exitDoor();
    if (door) route(haiyun202Doors[door].outside);
  });

  function refresh() {
    const chair = seating.occupied();
    hud.toggleAttribute("data-haiyun-202-seat", !!chair);
    const visible = allowed();
    if (panel.hidden === visible) panel.hidden = !visible;
    if (!visible) return;

    const door = chair ? undefined : exitDoor();
    const ready = !chair && !door ? seating.available() : undefined;
    for (const { id, label, element } of choices) {
      const hidden = !!(chair || door);
      if (element.hidden !== hidden) element.hidden = hidden;
      const sitHere = ready === id;
      const text = sitHere ? label + "坐下" : "找" + label + "座";
      if (element.textContent !== text) element.textContent = text;
      if (sitHere && !element.hasAttribute("aria-keyshortcuts"))
        element.setAttribute("aria-keyshortcuts", "E");
      else if (!sitHere && element.hasAttribute("aria-keyshortcuts"))
        element.removeAttribute("aria-keyshortcuts");
    }
    if (stand.hidden === !!chair) stand.hidden = !chair;
    if (exit.hidden === !!door) exit.hidden = !door;
    if (door) {
      const text = door === "stairs" ? "从楼梯口离开" : "从连廊门离开";
      if (exit.textContent !== text) exit.textContent = text;
    }
  }

  function changed() {
    input.pauseVisit();
    if (input.navigation) input.navigation.following = false;
    refresh();
    wake();
  }

  function sit(id: HaiyunSeatId) {
    if (!seating.enter(id)) return false;
    input.classWalk?.confirmSeat(id);
    changed();
    return true;
  }

  function leave() {
    if (!seating.leave()) return false;
    changed();
    return true;
  }

  function interact() {
    if (!allowed()) return false;
    if (seating.occupied()) return leave();
    const id = !exitDoor() && seating.available();
    return !!id && sit(id);
  }

  function key(event: KeyboardEvent) {
    if ((event.code !== "KeyE" && event.code !== "Escape") || !allowed()) return false;
    const chair = seating.occupied();
    const id = event.code === "KeyE" && !chair && !exitDoor() && seating.available();
    if (!chair && !id) return false;
    event.preventDefault();
    if (!event.repeat) {
      if (chair) leave();
      else if (id) sit(id);
    }
    return true;
  }

  return {
    update(available: boolean) {
      enabled = available;
      refresh();
    },
    leave,
    interact,
    key,
    get occupied() {
      return !!seating.occupied();
    },
  };
}
