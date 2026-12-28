import { Mesh, MeshBasicMaterial, RingGeometry, type Scene } from "three";
import type { Game } from "./game";
import { haiyunRoomAt } from "./haiyun-rooms";
import type { Input } from "./hud";
import { createReadingSeating, readingChair, type ReadingView } from "./reading-seat";
import "./reading-hud.css";

const views: Readonly<Partial<Record<string, ReadingView>>> = {
  Digit1: "window",
  Digit2: "bears",
  Digit3: "shelf",
};
type Presentation = "hidden" | "guide" | "sit" | "seated";

export function createReadingHud(game: Game, input: Input, scene: Scene, wake: () => void) {
  const seating = createReadingSeating(game);
  const hud = document.getElementById("hud")!;
  const panel = document.createElement("div");
  panel.id = "readingVisit";
  panel.hidden = true;
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "海韵分馆窗边座位");

  const hint = document.createElement("span");
  hint.id = "readingHint";
  hint.textContent = "沿入口右手的弧窗走到第一把椅子";
  panel.append(hint);

  function button(id: string, label: string, shortcut: string, run: () => void) {
    const control = document.createElement("button");
    control.id = "reading" + id;
    control.type = "button";
    control.setAttribute("aria-keyshortcuts", shortcut);
    const keycap = document.createElement("kbd");
    keycap.setAttribute("aria-hidden", "true");
    keycap.textContent = shortcut.split(" ")[0]!;
    control.append(keycap, label);
    control.onclick = run;
    panel.append(control);
    return control;
  }

  const sit = button("Sit", "坐到窗边", "E", () => enter());
  const windowView = button("Window", "看窗外", "1", () => look("window"));
  const bears = button("Bears", "放大小熊", "2", () => look("bears"));
  const shelf = button("Shelf", "放大心灵专架", "3", () => look("shelf"));
  const stand = button("Stand", "起身", "E Escape", () => {
    if (allowed()) leave();
  });
  const viewButtons = { window: windowView, bears, shelf };
  hud.append(panel);

  const marker = new Mesh(
    new RingGeometry(0.29, 0.37, 32).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      color: "#ffe1ae",
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }),
  );
  marker.name = "分馆窗边座位";
  marker.position.set(readingChair.approach.x, readingChair.y + 0.09, readingChair.approach.z);
  marker.visible = false;
  scene.add(marker);

  let enabled = false;
  let displayed: Presentation | undefined;
  let displayedView: ReadingView | undefined;

  function indoors() {
    if (!enabled) return false;
    if (seating.chair()) return true;
    if (!game.walkingOnGround) return false;
    const { x, z } = game.player;
    return haiyunRoomAt(x, z, game.height)?.id === "library";
  }

  function allowed() {
    return indoors() && !document.hidden && !document.querySelector("dialog[open]");
  }

  function refresh() {
    const occupied = !!seating.chair();
    let next: Presentation = "hidden";
    if (allowed()) {
      if (occupied) next = "seated";
      else if (seating.available()) next = "sit";
      else if (!input.navigation) next = "guide";
    }
    const nextView = seating.view();
    if (
      displayed === next &&
      displayedView === nextView &&
      hud.hasAttribute("data-reading-seat") === occupied
    )
      return false;
    displayed = next;
    displayedView = nextView;
    panel.hidden = next === "hidden";
    hint.hidden = next !== "guide";
    sit.hidden = next !== "sit";
    stand.hidden = next !== "seated";
    for (const [view, control] of Object.entries(viewButtons)) {
      control.hidden = next !== "seated";
      control.setAttribute("aria-pressed", String(view === nextView));
    }
    marker.visible = next === "guide";
    hud.toggleAttribute("data-reading-seat", occupied);
    wake();
    return true;
  }

  function changedSeat() {
    // This releases mouse lock and held controls without touching the current route.
    input.pauseVisit();
    if (!refresh()) wake();
  }

  function leave() {
    if (!seating.leave()) return false;
    changedSeat();
    if (!panel.hidden && !sit.hidden) sit.focus({ preventScroll: true });
    return true;
  }

  function enter() {
    if (!allowed() || !seating.enter()) return false;
    changedSeat();
    windowView.focus({ preventScroll: true });
    return true;
  }

  function interact() {
    return seating.chair() ? allowed() && leave() : enter();
  }

  function look(view: ReadingView) {
    if (!allowed() || !seating.lookAt(view)) return;
    game.manualView = 1.8;
    if (!refresh()) wake();
  }

  function key(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey || !allowed()) return false;
    const occupied = !!seating.chair();
    const view = views[event.code];
    const relevant = occupied
      ? event.code === "Escape" || event.code === "KeyE" || !!view
      : event.code === "KeyE" && !!seating.available();
    if (!relevant) return false;
    event.preventDefault();
    if (!event.repeat) {
      if (occupied && view) look(view);
      else interact();
    }
    return true;
  }

  function reset() {
    enabled = false;
    if (!leave()) refresh();
  }

  function update(_dt: number, available: boolean) {
    if (!available) return reset();
    enabled = true;
    refresh();
  }

  return { update, interact, leave, key, reset, fov: seating.fov };
}
