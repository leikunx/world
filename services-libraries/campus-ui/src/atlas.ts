import type { PlaceEntry } from "./places";
import { add, button, byId, write } from "./overlay";

type Search<Place> = {
  placeholder: string;
  label: string;
  all: string;
  categories: readonly string[];
  empty: string;
  matches: (text: string, category: string) => readonly Place[];
  distance: (place: Place) => string;
  select: (place: Place) => void;
};

export function placeSearch<Place extends { name: string }>(
  body: HTMLElement,
  config: Search<Place>,
) {
  const input = add(body, "input");
  input.placeholder = config.placeholder;
  input.type = "search";
  input.setAttribute("aria-label", config.label);
  const row = add(body, "div", "", "categories");
  const list = add(body, "div", "", "list");
  const kinds = ["", ...config.categories];
  let category = "";
  for (const kind of kinds)
    button(row, kind || config.all, () => {
      category = kind;
      refresh();
    });

  function refresh() {
    list.replaceChildren();
    list.scrollTop = 0;
    Array.from(row.children).forEach((b, i) =>
      b.setAttribute("aria-pressed", String(category === kinds[i])),
    );
    const matches = config.matches(input.value, category);
    for (const place of matches) {
      const choice = button(list, place.name, () => config.select(place));
      add(choice, "small", config.distance(place));
    }
    if (!matches.length) add(list, "p", config.empty);
  }

  refresh();
  input.oninput = refresh;
  input.onkeydown = (event) => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      if (!event.repeat) list.querySelector("button")?.click();
    }
  };
  input.focus();
}

const arrows: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
};
const shortcuts: Record<string, string> = {
  Slash: "search",
  KeyC: "locate",
  KeyV: "top",
  KeyH: "mapHelp",
  KeyN: "north",
  Home: "fit",
  KeyP: "aerial",
  KeyM: "back",
  Equal: "plus",
  Minus: "minus",
};

/** Call only after the active map accepts the keyboard event. */
export function atlasKey(
  event: Pick<KeyboardEvent, "code" | "repeat" | "preventDefault">,
  pan: (x: number, z: number) => void,
  escape: () => void,
) {
  const delta = Object.hasOwn(arrows, event.code) && arrows[event.code];
  if (delta) {
    event.preventDefault();
    pan(delta[0], delta[1]);
    return;
  }
  if (event.repeat) return;
  if (event.code === "Escape") {
    event.preventDefault();
    escape();
    return;
  }
  const id = Object.hasOwn(shortcuts, event.code) && shortcuts[event.code];
  if (id) {
    event.preventDefault();
    byId(id).click();
  }
}

type AtlasMode = "whitebox" | "sandbox";

export function atlasLayers(
  mode: () => AtlasMode,
  draw: (forest: boolean, relief: boolean) => void,
) {
  let labels = true,
    forest = true,
    relief = false;
  function refresh() {
    byId("labels").setAttribute("aria-pressed", String(labels));
    byId("trees").setAttribute("aria-pressed", String(forest && mode() === "sandbox"));
    byId("contours").setAttribute("aria-pressed", String(relief));
    byId("trees").disabled = mode() === "whitebox";
    byId("reliefKey").hidden = !relief;
    draw(forest, relief);
  }
  byId("layers").onclick = () => {
    byId("layerPanel").hidden = !byId("layerPanel").hidden;
  };
  byId("labels").onclick = () => {
    labels = !labels;
    refresh();
  };
  byId("trees").onclick = () => {
    forest = !forest;
    refresh();
  };
  byId("contours").onclick = () => {
    relief = !relief;
    refresh();
  };
  return {
    get labels() {
      return labels;
    },
    encode: () => [labels, forest, relief].map(Number).join(""),
    restore(state: string | null) {
      if (state && /^[01]{3}$/.test(state)) {
        labels = state[0] === "1";
        forest = state[1] === "1";
        relief = state[2] === "1";
      }
      refresh();
    },
  };
}

// Invalidate only this map action. Other views may still need the same download.
export function atlasRequest() {
  type Trigger = Pick<HTMLButtonElement, "disabled">;
  let pending: { trigger?: Trigger } | undefined;

  function cancel() {
    if (pending?.trigger) pending.trigger.disabled = false;
    pending = undefined;
  }

  return {
    cancel,
    begin(trigger?: Trigger) {
      cancel();
      const request = { trigger };
      pending = request;
      if (trigger) trigger.disabled = true;
      return {
        get current() {
          return pending === request;
        },
        finish() {
          if (pending === request) cancel();
        },
      };
    },
  };
}

export function readView(params: URLSearchParams) {
  const xy = params.get("point")?.split(",").map(Number);
  const n = Number(params.get("angle"));
  const values = params.get("camera")?.split(",").map(Number);
  const valid =
    values?.length === 6 &&
    values.every((v) => Number.isFinite(v) && Math.abs(v) < 10000) &&
    values[1]! > values[4]! &&
    Math.abs(values[3]!) < 2500 &&
    Math.abs(values[5]!) < 2500;
  return {
    point: xy?.length === 2 ? ([xy[0]!, xy[1]!] as const) : undefined,
    angle: Number.isInteger(n) && n > 0 && n < 5 ? n - 1 : undefined,
    camera: valid ? values : undefined,
  };
}

export function viewLink(
  url: URL,
  view: {
    places: readonly PlaceEntry[];
    selected?: PlaceEntry;
    angle: number;
    camera: readonly number[];
    layers: string;
  },
) {
  const { places, selected, angle, camera, layers } = view;
  const query = url.searchParams;
  if (selected && places.includes(selected)) query.set("place", selected.key);
  if (selected?.key === "custom") query.set("point", [selected.x, selected.z].join(","));
  query.set("angle", String(angle + 1));
  query.set("camera", camera.map((n) => n.toFixed(3)).join(","));
  query.set("layers", layers);
  return url.href;
}

export function bindAtlasPlaces<Place extends { name: string }>(
  world: {
    play(action: "fly" | "walk" | "guide" | "start" | "resume", place?: Place): void;
    openMap(mode: AtlasMode, place?: Place): void;
  },
  map: {
    picker: HTMLSelectElement;
    options: readonly Place[];
    selected(): Place | undefined;
    mode(): AtlasMode;
    choose(place: Place): void;
    overview(): void;
    unselect(): void;
    turn(place: Place): void;
    stopTour(): void;
  },
) {
  const { picker, options } = map;
  options.forEach((p, i) => picker.add(new Option(p.name, String(i))));
  picker.onchange = () => {
    if (!picker.value) map.overview();
    else map.choose(options[Number(picker.value)]!);
    picker.blur();
  };
  byId("dismiss").onclick = map.unselect;
  byId("angle").onclick = () => {
    const place = map.selected();
    if (place) map.turn(place);
  };
  byId("visit").onclick = () => world.play("fly", map.selected());
  byId("land").onclick = () => world.play("walk", map.selected());
  byId("guide").onclick = () => world.play("guide", map.selected());
  byId("start").onclick = () => world.play("start");
  byId("resume").onclick = byId("back").onclick = () => world.play("resume");
  function toggleMode(next: AtlasMode) {
    if (map.mode() !== next) {
      // Stopping a tour can restore the previously selected place.
      map.stopTour();
      world.openMap(next, map.selected());
    }
  }
  byId("whitebox").onclick = () => toggleMode("whitebox");
  byId("sandbox").onclick = () => toggleMode("sandbox");
}

type ScreenPoint = { x: number; y: number; z: number };
type ScreenBox = Pick<DOMRect, "left" | "top" | "right" | "bottom">;

// Project the route and its labels against one viewport snapshot per frame.
// The map supplies its own camera projection, elevations and panel bounds.
export function atlasLayout<P>(
  line: Pick<SVGPathElement, "getAttribute" | "setAttribute">,
  project: (point: P) => ScreenPoint,
) {
  const boxes: ScreenBox[] = [];
  let width = 0;
  let height = 0;
  return {
    begin(w: number, h: number, route: readonly P[]) {
      width = w;
      height = h;
      boxes.length = 0;
      if (!route.length) return;
      let d = "";
      let connected = false;
      for (const point of route) {
        const p = project(point);
        if (p.z < -1 || p.z > 1) {
          connected = false;
          continue;
        }
        d +=
          (connected ? "L" : "M") +
          Math.round(((p.x + 1) * width) / 2) +
          " " +
          Math.round(((1 - p.y) * height) / 2);
        connected = true;
      }
      if (line.getAttribute("d") !== d) line.setAttribute("d", d);
    },
    avoid(box: ScreenBox) {
      boxes.push(box);
    },
    label(point: ScreenPoint, w: number, h: number) {
      const x = Math.round((point.x + 1) * 0.5 * width);
      const y = Math.round((1 - point.y) * 0.5 * height);
      if (
        point.z > 1 ||
        point.z < -1 ||
        x < w / 2 + 5 ||
        x > width - w / 2 - 5 ||
        y < 58 ||
        y > height - 56
      )
        return;
      const left = x - w / 2;
      const right = x + w / 2;
      const top = y - h / 2;
      const bottom = y + h / 2;
      for (const b of boxes) {
        if (left < b.right + 8 && right > b.left - 8 && top < b.bottom + 6 && bottom > b.top - 6)
          return;
      }
      boxes.push({ left, top, right, bottom });
      return "translate(" + x + "px," + y + "px) translate(-50%,-50%)";
    },
  };
}

// Keep the same button for as long as a place stays on screen. Reassigning
// every later label when one is occluded can redirect keyboard activation.
export function atlasLabels<Place extends object>(
  root: HTMLElement,
  text: (place: Place) => string,
  activate: (place: Place, event: MouseEvent) => void,
) {
  const displayed = new Map<Place, HTMLButtonElement>();
  const assigned = new WeakMap<HTMLButtonElement, Place>();
  const capacity = 18;
  function create() {
    const b = add(root, "button");
    b.hidden = true;
    b.onclick = (event) => {
      const place = assigned.get(b);
      if (place) activate(place, event);
    };
    return b;
  }
  const spare = Array.from({ length: capacity }, create).reverse();
  return {
    capacity,
    placeFor: (button: HTMLButtonElement) => assigned.get(button),
    draw(projected: ReadonlyMap<Place, string>, selected: Place | undefined) {
      for (const [place, node] of displayed) {
        if (projected.has(place)) continue;
        displayed.delete(place);
        assigned.delete(node);
        if (document.activeElement === node) node.blur();
        spare.push(node);
      }
      for (const [place, transform] of projected) {
        let node = displayed.get(place);
        if (!node) {
          node = spare.pop() ?? create();
          displayed.set(place, node);
          assigned.set(node, place);
          write(node, text(place));
          if (node.hidden) node.hidden = false;
        }
        node.style.transform = transform;
        node.classList.toggle("active", place === selected);
      }
      for (const node of spare) if (!node.hidden) node.hidden = true;
    },
  };
}

type OrbitVector<V> = {
  clone(): V;
  set(x: number, y: number, z: number): V;
  add(v: V): V;
  sub(v: V): V;
  setLength(n: number): V;
  multiplyScalar(n: number): V;
  applyAxisAngle(axis: V, angle: number): V;
  setFromSphericalCoords(radius: number, polar: number, azimuth: number): V;
};

// Use the map's own OrbitControls and vectors without importing a renderer.
export function bindAtlasOrbit<V extends OrbitVector<V>>(
  controls: {
    object: { position: V };
    target: V;
    minDistance: number;
    maxDistance: number;
    getDistance(): number;
    getPolarAngle(): number;
    getAzimuthalAngle(): number;
  },
  manual: () => void,
  update: () => void,
) {
  const {
    target,
    object: { position },
  } = controls;

  function zoom(factor: number) {
    // Leaving a tour can restore a different eye and target.
    manual();
    const distance = controls.getDistance();
    const next = Math.max(controls.minDistance, Math.min(controls.maxDistance, distance * factor));
    if (Math.abs(distance - next) < 1e-6) return;
    position.sub(target).setLength(next).add(target);
    update();
  }

  function rotate(overhead: boolean) {
    manual();
    const polar = controls.getPolarAngle();
    const phi = overhead ? (polar < 0.05 ? 0.77 : 0.001) : polar;
    const theta = overhead ? controls.getAzimuthalAngle() : 0;
    position.setFromSphericalCoords(controls.getDistance(), phi, theta).add(target);
    update();
  }

  byId("plus").onclick = () => zoom(0.72);
  byId("minus").onclick = () => zoom(1 / 0.72);
  byId("north").onclick = () => rotate(false);
  byId("top").onclick = () => rotate(true);
  return function pan(x: number, z: number) {
    manual();
    const step = target
      .clone()
      .set(x, 0, z)
      .applyAxisAngle(target.clone().set(0, 1, 0), controls.getAzimuthalAngle())
      .multiplyScalar(controls.getDistance() * 0.038);
    target.add(step);
    position.add(step);
    update();
  };
}

// OrbitControls can emit a change at a zoom limit from rounding alone.
// Compare with the last drawing, so small deltas still accumulate into motion.
export function bindAtlasMotion<
  V extends {
    clone(): V;
    copy(v: V): V;
    distanceToSquared(v: V): number;
  },
>(
  controls: {
    object: { position: V };
    target: V;
    addEventListener(type: "start" | "end" | "change", listener: () => void): void;
  },
  active: () => boolean,
  change: (manual: boolean) => void,
) {
  const {
    object: { position },
    target,
  } = controls;
  const eye = position.clone();
  const center = target.clone();
  let interacting = false;
  let drawn = false;
  function cancel() {
    interacting = false;
  }
  controls.addEventListener("start", () => {
    interacting = true;
  });
  controls.addEventListener("end", cancel);
  controls.addEventListener("change", () => {
    if (!active()) return;
    if (
      interacting &&
      drawn &&
      position.distanceToSquared(eye) < 1e-16 &&
      target.distanceToSquared(center) < 1e-16
    )
      return;
    change(interacting);
  });
  return {
    cancel,
    get interacting() {
      return interacting;
    },
    rendered() {
      eye.copy(position);
      center.copy(target);
      drawn = true;
    },
  };
}

// Bind once per map. The host keeps label selection and world picking local.
export function bindAtlasGestures(
  surface: HTMLElement,
  controls: { connect(surface: HTMLElement): void },
  motion: { readonly interacting: boolean; cancel(): void },
  active: () => boolean,
  select: (end: PointerEvent, start: PointerEvent) => void,
) {
  let tap: PointerEvent | undefined;
  const touches = new Set<number>();
  function cancel() {
    if (!touches.size && !motion.interacting) return;
    tap = undefined;
    motion.cancel();
    const held = [...touches];
    touches.clear();
    for (const id of held) {
      if (surface.hasPointerCapture(id)) surface.releasePointerCapture(id);
    }
    // A release in another tab never reaches this document. Reconnecting
    // clears pending pointers in OrbitControls without resetting the camera.
    controls.connect(surface);
  }
  surface.addEventListener("lostpointercapture", (e) => {
    if (touches.has(e.pointerId)) cancel();
  });
  surface.addEventListener("pointerdown", (e) => {
    if (!active()) return;
    touches.add(e.pointerId);
    tap = touches.size === 1 && e.button === 0 && e.isPrimary ? e : undefined;
  });
  const moved = (start: PointerEvent, e: PointerEvent) =>
    Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 5;
  surface.addEventListener("pointermove", (e) => {
    if (tap && moved(tap, e)) tap = undefined;
  });
  // Clear the tap before the controls release capture during cancellation.
  surface.addEventListener(
    "pointercancel",
    (e) => {
      touches.delete(e.pointerId);
      tap = undefined;
    },
    { capture: true },
  );
  surface.addEventListener("pointerup", (e) => {
    touches.delete(e.pointerId);
    const start = tap;
    tap = undefined;
    if (active() && start && e.pointerId === start.pointerId && !moved(start, e)) select(e, start);
  });
  return cancel;
}

type Drag = { PAN: number; ROTATE: number };

export function bindAtlasDrag(
  controls: {
    mouseButtons: { LEFT?: number | null; RIGHT?: number | null };
    touches: { ONE?: number | null };
  },
  mouse: Drag,
  touch: Drag,
) {
  function drag(pan: boolean) {
    controls.mouseButtons.LEFT = pan ? mouse.PAN : mouse.ROTATE;
    controls.mouseButtons.RIGHT = pan ? mouse.ROTATE : mouse.PAN;
    controls.touches.ONE = pan ? touch.PAN : touch.ROTATE;
    byId("pan").setAttribute("aria-pressed", String(pan));
    byId("rotate").setAttribute("aria-pressed", String(!pan));
  }
  byId("pan").onclick = () => drag(true);
  byId("rotate").onclick = () => drag(false);
}
