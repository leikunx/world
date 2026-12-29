import { expect, test } from "bun:test";
import { atlasLabels } from "../src/atlas";
import { withDOM } from "./dom";

type Place = { name: string };
const library = { name: "Library" };
const gym = { name: "Gym" };
const gate = { name: "Gate" };

function exercise(run: (scene: ReturnType<typeof setup>) => void) {
  const scene = setup();
  withDOM({ document: scene.document }, () => run(scene));
}

function setup() {
  const buttons: Marker[] = [];
  const events: [Place, number][] = [];
  let focus: Marker | undefined;
  const writes: string[] = [];
  class Marker {
    private text = "";
    private invisible = false;
    style = { transform: "" };
    active = false;
    classList = {
      toggle: (name: string, active: boolean) => {
        if (name === "active") this.active = active;
      },
    };
    onclick = (_event: { detail: number }) => {};
    get textContent() {
      return this.text;
    }
    set textContent(value: string) {
      writes.push("text");
      this.text = value;
    }
    get hidden() {
      return this.invisible;
    }
    set hidden(value: boolean) {
      writes.push("hidden");
      this.invisible = value;
    }
    focus() {
      focus = this;
    }
    blur() {
      writes.push("blur:" + this.text);
      if (focus === this) focus = undefined;
    }
  }
  const document = {
    createElement: () => new Marker(),
    get activeElement() {
      return focus;
    },
  };
  const parent = {
    append(b: Marker) {
      buttons.push(b);
    },
  };
  return {
    buttons,
    events,
    document,
    writes,
    bind: () =>
      atlasLabels<Place>(
        parent as unknown as HTMLElement,
        (place) => place.name,
        (place, event) => events.push([place, event.detail]),
      ),
  };
}

test("an occluded neighbor cannot move keyboard focus to another place", () => {
  exercise(({ buttons, bind, document, events, writes }) => {
    const labels = bind();
    labels.draw(
      new Map([
        [library, "A"],
        [gym, "B"],
        [gate, "C"],
      ]),
      library,
    );
    const middle = buttons[1]!;
    const click = middle.onclick;
    middle.focus();
    writes.length = 0;
    labels.draw(
      new Map([
        [gate, "D"],
        [gym, "E"],
      ]),
      gym,
    );
    expect(document.activeElement === middle).toBe(true);
    expect(labels.placeFor(middle as unknown as HTMLButtonElement)).toBe(gym);
    expect(middle.textContent).toBe("Gym");
    expect(middle.active).toBe(true);
    expect(buttons[2]!.active).toBe(false);
    expect(middle.style.transform).toBe("E");
    expect(middle.onclick).toBe(click);
    expect(writes).toEqual(["hidden"]);
    middle.onclick({ detail: 0 });
    expect(events).toEqual([[gym, 0]]);
    writes.length = 0;
    labels.draw(
      new Map([
        [gate, "D"],
        [gym, "E"],
      ]),
      undefined,
    );
    expect(middle.active).toBe(false);
    expect(writes).toEqual([]);
  });
});

test("blur before reusing a focused button and clear hidden destinations", () => {
  exercise(({ buttons, bind, document, events, writes }) => {
    const labels = bind();
    labels.draw(new Map([[library, "A"]]), library);
    const b = buttons[0]!;
    b.focus();
    writes.length = 0;
    labels.draw(new Map([[gym, "B"]]), undefined);
    expect(document.activeElement).toBeUndefined();
    expect(writes).toEqual(["blur:Library", "text"]);
    expect(b.hidden).toBe(false);
    expect(b.textContent).toBe("Gym");
    expect(b.active).toBe(false);
    b.onclick({ detail: 1 });
    labels.draw(new Map(), undefined);
    expect(b.hidden).toBe(true);
    expect(labels.placeFor(b as unknown as HTMLButtonElement)).toBeUndefined();
    b.onclick({ detail: 0 });
    expect(events).toEqual([[gym, 1]]);
  });
});

test("identical captions do not merge place identities or select a hidden target", () => {
  exercise(({ buttons, bind, events }) => {
    const labels = bind();
    const other = { name: library.name };
    labels.draw(
      new Map([
        [library, "A"],
        [other, "B"],
      ]),
      other,
    );
    expect(buttons.filter((b) => !b.hidden)).toHaveLength(2);
    expect(buttons[0]!.active).toBe(false);
    expect(buttons[1]!.active).toBe(true);
    buttons[1]!.onclick({ detail: 1 });
    expect(events[0]?.[0]).toBe(other);
    labels.draw(new Map([[library, "C"]]), library);
    expect(labels.placeFor(buttons[1] as unknown as HTMLButtonElement)).toBeUndefined();
    expect(labels.placeFor(buttons[0] as unknown as HTMLButtonElement)).toBe(library);
  });
});
