import type { PlaceEntry } from "./places";
import { add, button, byId } from "./overlay";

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

export function atlasLayers(
  mode: () => "whitebox" | "sandbox",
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
