import { expect, test } from "bun:test";
import { atlasKey, atlasLayers, placeSearch } from "../src/atlas";
import { withDOM } from "./dom";

test("movement repeats but map actions and Escape run once per key press", () => {
  const calls: string[] = [];
  const document = { getElementById: (id: string) => ({ click: () => calls.push(id) }) };
  function press(code: string, repeat = false) {
    calls.length = 0;
    atlasKey(
      { code, repeat, preventDefault: () => calls.push("prevent") },
      (x, z) => calls.push([x, z].join(",")),
      () => calls.push("escape"),
    );
    return calls;
  }
  withDOM({ document }, () => {
    for (const [direction, key, step] of [
      ["ArrowUp", "KeyW", "0,-1"],
      ["ArrowDown", "KeyS", "0,1"],
      ["ArrowLeft", "KeyA", "-1,0"],
      ["ArrowRight", "KeyD", "1,0"],
    ] as const) {
      expect(press(direction)).toEqual(["prevent", step]);
      expect(press(key, true)).toEqual(["prevent", step]);
    }
    for (const [code, id] of Object.entries({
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
      Escape: "escape",
    })) {
      expect(press(code)).toEqual(["prevent", id]);
      expect(press(code, true)).toEqual([]);
    }
    for (const code of ["Space", "Enter", "toString", "__proto__"]) expect(press(code)).toEqual([]);
  });
});

test("whitebox hides trees without discarding the sandbox choice or the other layers", () => {
  class Control {
    hidden = false;
    disabled = false;
    pressed = "";
    onclick = () => {};
    setAttribute(name: string, value: string) {
      if (name === "aria-pressed") this.pressed = value;
    }
  }
  const ids = ["labels", "trees", "contours", "reliefKey", "layers", "layerPanel"] as const;
  const controls = Object.fromEntries(ids.map((id) => [id, new Control()])) as Record<
    (typeof ids)[number],
    Control
  >;
  const document = { getElementById: (id: keyof typeof controls) => controls[id] };
  const { labels, trees, contours, reliefKey, layers, layerPanel } = controls;
  const draws: boolean[][] = [];
  let mode: "whitebox" | "sandbox" = "whitebox";
  withDOM({ document }, () => {
    const state = atlasLayers(
      () => mode,
      (...args) => draws.push(args),
    );
    expect(draws).toEqual([]);
    expect(state.encode()).toBe("110");
    state.restore("011");
    expect(trees.disabled).toBe(true);
    expect(trees.pressed).toBe("false");
    expect(state.labels).toBe(false);
    expect(reliefKey.hidden).toBe(false);
    expect(draws).toEqual([[true, true]]);
    mode = "sandbox";
    for (const invalid of ["11", "0000", "102", null]) {
      state.restore(invalid);
      expect(state.encode()).toBe("011");
    }
    expect(trees.disabled).toBe(false);
    expect(trees.pressed).toBe("true");
    labels.onclick();
    trees.onclick();
    contours.onclick();
    expect(state.encode()).toBe("100");
    expect([labels.pressed, trees.pressed, contours.pressed]).toEqual(["true", "false", "false"]);
    expect(reliefKey.hidden).toBe(true);
    expect(draws.slice(-3)).toEqual([
      [true, true],
      [false, true],
      [false, false],
    ]);
    layerPanel.hidden = true;
    layers.onclick();
    expect(layerPanel.hidden).toBe(false);
    expect(draws).toHaveLength(8);
  });
});

test("search keeps the local match order and waits for composition and key release", () => {
  class Item {
    value = "";
    textContent = "";
    scrollTop = 0;
    focused = false;
    children: Item[] = [];
    attributes = new Map<string, string>();
    constructor(readonly tag: string) {}
    append(child: Item) {
      this.children.push(child);
    }
    replaceChildren() {
      this.children.length = 0;
    }
    setAttribute(k: string, v: string) {
      this.attributes.set(k, v);
    }
    querySelector(tag: string) {
      return this.children.find((child) => child.tag === tag);
    }
    focus() {
      this.focused = true;
    }
    click() {
      this.onclick();
    }
    onclick = () => {};
    oninput = () => {};
    onkeydown = (
      _event: Pick<KeyboardEvent, "key" | "isComposing" | "repeat" | "preventDefault">,
    ) => {};
  }
  const body = new Item("div");
  const document = { createElement: (tag: string) => new Item(tag) };
  const a = { name: "West", steps: 8 },
    b = { name: "East", steps: 3 };
  const selected: (typeof a)[] = [];
  withDOM({ document }, () => {
    placeSearch(body as unknown as HTMLElement, {
      placeholder: "Name",
      label: "Find",
      all: "All",
      categories: ["One"],
      empty: "None",
      matches: (term, category) => (term ? [] : category === "One" ? [b] : [a, b]),
      distance: (place) => String(place.steps),
      select: (place) => selected.push(place),
    });
    const [input, row, list] = body.children as [Item, Item, Item];
    function enter(isComposing = false, repeat = false) {
      let prevented = false;
      input.onkeydown({
        key: "Enter",
        isComposing,
        repeat,
        preventDefault: () => {
          prevented = true;
        },
      });
      return prevented;
    }
    expect(input.focused).toBe(true);
    expect(input.attributes.get("aria-label")).toBe("Find");
    expect(list.children.map((el) => el.textContent)).toEqual(["West", "East"]);
    expect(enter(true)).toBe(false);
    expect(enter(false, true)).toBe(true);
    expect(selected).toEqual([]);
    list.scrollTop = 72;
    row.children[1]!.click();
    expect(list.scrollTop).toBe(0);
    expect(row.children.map((el) => el.attributes.get("aria-pressed"))).toEqual(["false", "true"]);
    expect(list.children[0]!.children[0]!.textContent).toBe("3");
    expect(enter()).toBe(true);
    expect(selected[0]).toBe(b);
    input.value = "missing";
    input.oninput();
    expect(list.children[0]!.textContent).toBe("None");
    expect(enter()).toBe(true);
    expect(selected).toHaveLength(1);
  });
});
