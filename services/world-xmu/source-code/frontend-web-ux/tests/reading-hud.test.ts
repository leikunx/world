import { expect, mock, test } from "bun:test";
import { Scene } from "three";
import { Game } from "../src/pages/home/game";
import type { Input } from "../src/pages/home/hud";
import { createReadingHud } from "../src/pages/home/reading-hud";
import { readingChair } from "../src/pages/home/reading-seat";

class HudNode {
  id = "";
  textContent = "";
  hidden = false;
  onclick?: () => void;
  readonly children: Array<HudNode | string> = [];
  readonly attributes = new Map<string, string>();
  readonly focus = mock(() => {});

  append(...children: Array<HudNode | string>) {
    this.children.push(...children);
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  hasAttribute(name: string) {
    return this.attributes.has(name);
  }
  toggleAttribute(name: string, present: boolean) {
    if (present) this.setAttribute(name, "");
    else this.attributes.delete(name);
  }
}

function withHud(run: (fixture: ReturnType<typeof createFixture>) => void) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "document");
  try {
    run(createFixture());
  } finally {
    if (prior) Object.defineProperty(globalThis, "document", prior);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

function createFixture() {
  const root = new HudNode();
  const doc = {
    hidden: false,
    dialogOpen: false,
    getElementById: (id: string) => (id === "hud" ? root : null),
    createElement: () => new HudNode(),
    querySelector: (selector: string) =>
      selector === "dialog[open]" && doc.dialogOpen ? {} : null,
  };
  Object.defineProperty(globalThis, "document", { configurable: true, value: doc });
  const game = new Game();
  const scene = new Scene();
  const route = Object.freeze({ following: true });
  const input = { navigation: undefined as typeof route | undefined, pauseVisit: mock(() => {}) };
  const wake = mock(() => {});
  const reading = createReadingHud(game, input as unknown as Input, scene, wake);
  const update = (enabled = true) => reading.update(1 / 60, enabled);
  const panel = root.children[0] as HudNode;
  function control(name: string) {
    return panel.children.find(
      (node): node is HudNode => node instanceof HudNode && node.id === `reading${name}`,
    )!;
  }
  function key(code: string, repeat = false) {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { code, repeat });
    const handled = reading.key(event as KeyboardEvent);
    expect(event.defaultPrevented).toBe(handled);
    return handled;
  }
  const marker = scene.getObjectByName("分馆窗边座位")!;
  return { doc, root, game, route, input, wake, reading, update, panel, control, key, marker };
}

test("the library guide yields to navigation and seat keys preserve the route and aisle pose", () => {
  withHud(({ root, game, route, input, wake, reading, update, panel, control, key, marker }) => {
    update();
    expect(panel.hidden).toBe(true);
    expect(marker.visible).toBe(false);
    expect(game.teleport({ x: 1084, z: -271.3 }, 0.8, -0.1)).toBe(true);
    update();
    expect(panel.hidden).toBe(false);
    expect(control("Hint").hidden).toBe(false);
    expect(control("Sit").hidden).toBe(true);
    expect(control("Window").hidden).toBe(true);
    expect(marker.visible).toBe(true);
    expect(marker.position.toArray()).toEqual([
      readingChair.approach.x,
      readingChair.y + 0.09,
      readingChair.approach.z,
    ]);
    expect(key("KeyE")).toBe(false);
    control("Sit").onclick!();
    expect(game.seated).toBe(false);
    wake.mockClear();
    update();
    expect(wake).not.toHaveBeenCalled();

    input.navigation = route;
    update();
    expect(panel.hidden).toBe(true);
    expect(marker.visible).toBe(false);
    expect(game.teleport(readingChair.approach, 0.8, -0.1)).toBe(true);
    const aisle = game.snapshot();
    update();
    expect(panel.hidden).toBe(false);
    expect(control("Sit").hidden).toBe(false);
    expect(control("Hint").hidden).toBe(true);
    wake.mockClear();
    expect(key("KeyE")).toBe(true);
    expect(wake).toHaveBeenCalledTimes(1);
    expect(input.pauseVisit).toHaveBeenCalledTimes(1);
    expect(root.hasAttribute("data-reading-seat")).toBe(true);
    expect(control("Sit").hidden).toBe(true);
    expect(control("Window").focus).toHaveBeenCalledTimes(1);
    expect(game.seated).toBe(true);
    expect(key("KeyE", true)).toBe(true);
    expect(game.seated).toBe(true);

    const seat = { ...game.player };
    const window = [game.view, game.pitch];
    expect(reading.fov(1.7)).toBeUndefined();
    expect(control("Window").attributes.get("aria-pressed")).toBe("true");
    expect(key("Digit2")).toBe(true);
    expect(reading.fov(1.7)).toBeLessThan(3);
    expect(control("Bears").attributes.get("aria-pressed")).toBe("true");
    const bears = [game.view, game.pitch];
    expect(bears).not.toEqual(window);
    control("Shelf").onclick!();
    expect(reading.fov(1.7)).toBeLessThan(6);
    expect(control("Bears").attributes.get("aria-pressed")).toBe("false");
    expect(control("Shelf").attributes.get("aria-pressed")).toBe("true");
    const shelf = [game.view, game.pitch];
    expect(shelf).not.toEqual(window);
    expect(shelf).not.toEqual(bears);
    expect(key("Digit3")).toBe(true);
    expect([game.view, game.pitch]).toEqual(shelf);
    game.view += 0.01;
    update();
    expect(reading.fov(1.7)).toBeUndefined();
    expect(control("Shelf").attributes.get("aria-pressed")).toBe("false");
    expect(key("Digit1")).toBe(true);
    expect([game.view, game.pitch]).toEqual(window);
    expect(reading.fov(1.7)).toBeUndefined();
    expect(game.player).toEqual(seat);
    expect(key("Digit2")).toBe(true);
    expect(key("Escape")).toBe(true);
    expect(reading.fov(1.7)).toBeUndefined();
    expect(input.pauseVisit).toHaveBeenCalledTimes(2);
    expect(input.navigation).toBe(route);
    expect(root.hasAttribute("data-reading-seat")).toBe(false);
    expect(control("Sit").focus).toHaveBeenCalledTimes(1);
    expect(key("KeyE", true)).toBe(true);
    expect(game.seated).toBe(false);
    expect(game.snapshot()).toEqual(aisle);
  });
});

test("seat buttons respect modal and hidden pages, and leaving the scene restores standing", () => {
  withHud(({ doc, root, game, reading, update, panel, control, key, marker }) => {
    expect(game.teleport(readingChair.approach, 0.8, -0.1)).toBe(true);
    const aisle = game.snapshot();
    update();
    doc.dialogOpen = true;
    expect(key("KeyE")).toBe(false);
    control("Sit").onclick!();
    expect(game.seated).toBe(false);
    doc.dialogOpen = false;
    control("Sit").onclick!();
    expect(game.seated).toBe(true);

    const window = [game.view, game.pitch];
    doc.hidden = true;
    update();
    expect(panel.hidden).toBe(true);
    expect(root.hasAttribute("data-reading-seat")).toBe(true);
    expect(key("Escape")).toBe(false);
    control("Stand").onclick!();
    control("Bears").onclick!();
    expect(game.seated).toBe(true);
    expect([game.view, game.pitch]).toEqual(window);
    doc.hidden = false;
    update();
    expect(panel.hidden).toBe(false);
    expect(control("Stand").hidden).toBe(false);
    control("Stand").onclick!();
    expect(game.seated).toBe(false);
    expect(game.snapshot()).toEqual(aisle);

    expect(reading.interact()).toBe(true);
    expect(key("KeyE")).toBe(true);
    expect(game.seated).toBe(false);
    control("Sit").onclick!();
    expect(game.seated).toBe(true);
    control("Shelf").onclick!();
    expect(reading.fov(1.7)).toBeDefined();
    update(false);
    expect(reading.fov(1.7)).toBeUndefined();
    expect(game.seated).toBe(false);
    expect(game.snapshot()).toEqual(aisle);
    expect(panel.hidden).toBe(true);
    expect(marker.visible).toBe(false);
    expect(root.hasAttribute("data-reading-seat")).toBe(false);
    expect(reading.interact()).toBe(false);
  });
});
