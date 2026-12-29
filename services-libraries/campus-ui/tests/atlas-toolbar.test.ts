import { expect, test } from "bun:test";
import { bindAtlasPlaces, bindAtlasDrag } from "../src/atlas";
import { withDOM } from "./dom";

class Button {
  onclick = () => {};
  pressed?: string;
  setAttribute(key: string, value: string) {
    if (key === "aria-pressed") this.pressed = value;
  }
}

function setup(run: (get: (id: string) => Button) => void) {
  const buttons = new Map<string, Button>();
  const get = (id: string) => {
    if (!buttons.has(id)) buttons.set(id, new Button());
    return buttons.get(id)!;
  };
  class Option {
    constructor(
      readonly text: string,
      readonly value: string,
    ) {}
  }
  withDOM({ document: { getElementById: get }, Option }, () => run(get));
}

test("the picker keeps option zero distinct from the overview and blurs after selection", () => {
  setup((get) => {
    const items = [{ name: "A" }, { name: "B" }];
    const added: unknown[] = [];
    const events: unknown[] = [];
    const picker = {
      value: "",
      add: (o: HTMLOptionElement) => added.push([o.text, o.value]),
      blur: () => events.push("blur"),
      onchange() {},
    };
    let selected: (typeof items)[number] | undefined;
    bindAtlasPlaces(
      {
        play() {},
        openMap() {},
      },
      {
        picker: picker as unknown as HTMLSelectElement,
        options: items,
        selected: () => selected,
        mode: () => "sandbox",
        choose(place) {
          selected = place;
          events.push(place);
        },
        overview: () => events.push("overview"),
        unselect() {
          selected = undefined;
          events.push("dismiss");
        },
        turn: (place) => events.push(["turn", place]),
        stopTour() {},
      },
    );
    expect(added).toEqual([
      ["A", "0"],
      ["B", "1"],
    ]);
    expect(events).toEqual([]);
    get("angle").onclick();
    for (const value of ["0", "1", ""]) {
      picker.value = value;
      picker.onchange();
      if (value) get("angle").onclick();
    }
    get("dismiss").onclick();
    get("angle").onclick();
    expect(events).toEqual([
      items[0],
      "blur",
      ["turn", items[0]],
      items[1],
      "blur",
      ["turn", items[1]],
      "overview",
      "blur",
      "dismiss",
    ]);
    expect(events[0]).toBe(items[0]);
  });
});

test("only a change of map stops the tour and it reads the restored destination", () => {
  setup((get) => {
    const first = { name: "A" },
      restored = { name: "B" };
    let selected = first,
      mode: "sandbox" | "whitebox" = "whitebox";
    const log: unknown[] = [];
    const world = {
      play(...args: unknown[]) {
        expect(this).toBe(world);
        log.push(args);
      },
      openMap(...args: unknown[]) {
        expect(this).toBe(world);
        log.push(args);
      },
    };
    bindAtlasPlaces(world, {
      picker: {} as HTMLSelectElement,
      options: [],
      selected: () => selected,
      mode: () => mode,
      choose() {},
      overview() {},
      unselect() {},
      turn() {},
      stopTour() {
        log.push("restore");
        selected = restored;
      },
    });
    get("whitebox").onclick();
    expect(log).toEqual([]);
    get("visit").onclick();
    get("sandbox").onclick();
    mode = "sandbox";
    for (const id of ["sandbox", "land", "guide", "start", "back", "resume", "whitebox"])
      get(id).onclick();
    expect(log).toEqual([
      ["fly", first],
      "restore",
      ["sandbox", restored],
      ["walk", restored],
      ["guide", restored],
      ["start"],
      ["resume"],
      ["resume"],
      "restore",
      ["whitebox", restored],
    ]);
  });
});

test("drag mode switches both mouse buttons and one finger while keeping zoom gestures", () => {
  setup((get) => {
    const controls = {
      mouseButtons: { LEFT: 1, MIDDLE: 4, RIGHT: 2 },
      touches: { ONE: 5, TWO: 6 },
    };
    bindAtlasDrag(controls, { PAN: 8, ROTATE: 3 }, { PAN: 7, ROTATE: 9 });
    expect(get("pan").pressed).toBeUndefined();
    expect(controls.mouseButtons.LEFT).toBe(1);
    for (const pan of [true, true, false, true]) {
      get(pan ? "pan" : "rotate").onclick();
      expect(controls.mouseButtons).toEqual({ LEFT: pan ? 8 : 3, MIDDLE: 4, RIGHT: pan ? 3 : 8 });
      expect(controls.touches).toEqual({ ONE: pan ? 7 : 9, TWO: 6 });
      expect(get("pan").pressed).toBe(String(pan));
      expect(get("rotate").pressed).toBe(String(!pan));
    }
  });
});
