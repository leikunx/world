import { bindMapGestures } from "@libraries/city-runtime/map-gestures";
import type { Point } from "./geography";
import type { MapView } from "./map-view";

export function gestures(field: HTMLElement, view: MapView, changed: () => void) {
  const arrows: Record<string, Point> = {
    ArrowUp: [0, 64],
    ArrowDown: [0, -64],
    ArrowLeft: [64, 0],
    ArrowRight: [-64, 0],
  };
  field.onkeydown = (event) => {
    const delta = arrows[event.key];
    if (delta) view.move(...delta);
    else if (event.key === "+" || event.key === "=") view.zoom(1.5);
    else if (event.key === "-") view.zoom(1 / 1.5);
    else return;
    event.preventDefault();
    changed();
  };
  const release = bindMapGestures(field, view, changed);
  field.onpointerup = field.onpointercancel = release;
}
