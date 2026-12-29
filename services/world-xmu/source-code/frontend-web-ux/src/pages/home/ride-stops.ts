import type { Game } from "./game";
import type { Kerb, Route } from "./transit-path";
import { platforms, type PlatformId } from "./transit-stops";
import "./ride-stops.css";

export type ShowTickets = (stop: PlatformId, line?: string) => void;
export function platformButton(
  game: Game,
  stops: Map<PlatformId, Kerb>,
  routes: Route[],
  pick: ShowTickets,
) {
  const eligible = new Map<PlatformId, PlatformId | undefined>();
  for (const r of routes)
    if (r.line.service !== "限行绕行")
      for (const [i, call] of r.calls.entries()) {
        const next = r.calls[i + 1] ?? (r.loop ? r.calls[0] : undefined);
        if (!next) continue;
        // Only show an unambiguous next stop, even if more routes are added.
        const same = !eligible.has(call.id) || eligible.get(call.id) === next.id;
        eligible.set(call.id, same ? next.id : undefined);
      }
  const button = document.createElement("button");
  button.id = "hail";
  button.hidden = true;
  button.setAttribute("aria-haspopup", "dialog");
  document.getElementById("hud")!.append(button);
  let selected: PlatformId | undefined;
  function update() {
    let id: PlatformId | undefined;
    if (game.walkingOnGround && !game.underground && !document.body.dataset.trial) {
      let best = 6.4;
      for (const stop of stops.values()) {
        const d = Math.hypot(game.player.x - stop.x, game.player.z - stop.z);
        if (d >= best || Math.abs(game.height - stop.y) > 2.1 || !eligible.has(stop.id)) continue;
        best = d;
        id = stop.id;
      }
      // A first-floor classroom can fall within the stop's horizontal
      // and vertical ranges. Keep the outdoor approach on floor zero
      // available. Choosing a trip from the map is a separate action.
      if (id && game.footSupport?.floor) id = undefined;
    }
    if (selected === id) return;
    selected = id;
    button.hidden = !id;
    if (id) {
      const next = id === "teaching" || id === "teachingBack" ? eligible.get(id) : undefined;
      button.className = next ? "withDirection" : "";
      button.textContent =
        platforms[id][0] + " · 乘车" + (next ? "\n下一站 " + platforms[next][0] : "");
    }
  }
  button.onclick = () => {
    // Recheck after a step across a doorway between HUD samples.
    const previous = selected;
    update();
    if (selected && selected === previous) pick(selected);
  };
  let next = -1;
  return () => {
    if (performance.now() < next) return;
    next = performance.now() + 155;
    update();
  };
}
