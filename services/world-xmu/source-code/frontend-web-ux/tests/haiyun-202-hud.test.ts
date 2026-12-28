import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game, type Point, type WalkTarget } from "../src/pages/home/game";
import { createHaiyun202Hud } from "../src/pages/home/haiyun-202-hud";
import {
  haiyun202Doors,
  haiyun202Seats,
  type HaiyunDoorId,
  type HaiyunSeatId,
} from "../src/pages/home/haiyun-classroom-seating";
import type { Input } from "../src/pages/home/hud";
import { along, haiyun } from "../src/pages/home/public-places";
import { terrainHeight } from "../src/pages/home/relief";
import { haiyunRooms } from "../src/pages/home/teaching-halls";

class ElementStub {
  id = "";
  hidden = false;
  textContent = "";
  children = new Map<string, ElementStub>();
  attributes = new Map<string, string>();
  onclick?: () => void;

  append(child: ElementStub) {
    this.children.set(child.id, child);
  }

  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }

  removeAttribute(name: string) {
    this.attributes.delete(name);
  }

  hasAttribute(name: string) {
    return this.attributes.has(name);
  }

  toggleAttribute(name: string, set: boolean) {
    if (set) this.setAttribute(name, "");
    else this.removeAttribute(name);
  }
}

function withHud(run: (fixture: ReturnType<typeof setup>) => void) {
  const root = new ElementStub();
  const documentStub = {
    hidden: false,
    modal: false,
    getElementById: () => root,
    createElement: () => new ElementStub(),
    querySelector: () => (documentStub.modal ? new ElementStub() : null),
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: documentStub });
  try {
    run(setup(root, documentStub));
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

function setup(root: ElementStub, documentStub: { modal: boolean }) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, false);
  campus.sign = () => {};
  haiyunRooms(campus, terrainHeight(908, 429));
  const routes: { target: WalkTarget; walked: boolean }[] = [];
  const confirmed: HaiyunSeatId[] = [];
  const classWalk = {
    phase: "seat",
    entryDoor: "stairs" as HaiyunDoorId,
    confirmSeat(id: HaiyunSeatId) {
      expect(game.seated).toBe(true);
      expect(game.player).toMatchObject({
        x: haiyun202Seats[id].seat.x,
        z: haiyun202Seats[id].seat.z,
      });
      confirmed.push(id);
      this.phase = "exit";
      return true;
    },
  };
  let pauses = 0;
  let wakes = 0;
  const input = {
    g: game,
    classWalk,
    navigation: { following: true },
    followPoint(target: WalkTarget, walked: boolean) {
      routes.push({ target, walked });
    },
    pauseVisit() {
      pauses++;
      game.speed = 0;
    },
  };
  const hud = createHaiyun202Hud(input as unknown as Input, () => wakes++);
  const panel = root.children.get("haiyun202Seats")!;

  function position(point: Point, floor: 1 | 2 = 2) {
    expect(game.teleport(point, 0.42, -0.12, floor)).toBe(true);
    hud.update(true);
  }

  function key(code: string, repeat = false) {
    let prevented = false;
    const event = {
      code,
      repeat,
      preventDefault() {
        prevented = true;
      },
    };
    return { handled: hud.key(event as KeyboardEvent), prevented };
  }

  return {
    root,
    panel,
    windowSeat: panel.children.get("haiyun202SeatWindow")!,
    aisleSeat: panel.children.get("haiyun202SeatAisle")!,
    stand: panel.children.get("haiyun202Stand")!,
    exit: panel.children.get("haiyun202Exit")!,
    game,
    classWalk,
    input,
    hud,
    routes,
    confirmed,
    documentStub,
    position,
    key,
    get pauses() {
      return pauses;
    },
    get wakes() {
      return wakes;
    },
  };
}

for (const [entry, choice, other, label] of [
  ["stairs", "window", "gallery", "从连廊门离开"],
  ["gallery", "aisle", "stairs", "从楼梯口离开"],
] as const) {
  test(`202 buttons guide to the ${choice} seat and the opposite door from ${entry}`, () =>
    withHud((ui) => {
      const { game, hud, panel, stand, exit, position, confirmed, routes } = ui;
      const seatButton = choice === "window" ? ui.windowSeat : ui.aisleSeat;
      const door = haiyun202Doors[entry];
      ui.classWalk.entryDoor = entry;
      hud.update(true);
      expect(panel.hidden).toBe(true);
      position(door.outside);
      expect(panel.hidden).toBe(true);
      position(door.inside);
      expect(panel.hidden).toBe(false);
      expect(seatButton.hidden).toBe(false);
      expect(exit.hidden).toBe(true);
      expect(stand.hidden).toBe(true);

      game.manualView = 1.2;
      const { view, manualView, pitch } = game;
      seatButton.onclick?.();
      expect(routes).toEqual([{ target: haiyun202Seats[choice].approach, walked: false }]);
      expect(game).toMatchObject({ view, manualView, pitch, seated: false });
      expect(confirmed).toEqual([]);
      expect(ui.pauses).toBe(0);

      position(haiyun202Seats[choice].approach);
      const aisle = game.snapshot();
      expect(seatButton.textContent).toBe(choice === "window" ? "靠窗坐下" : "靠过道坐下");
      expect(seatButton.attributes.get("aria-keyshortcuts")).toBe("E");
      seatButton.onclick?.();
      expect(confirmed).toEqual([choice]);
      expect(hud.occupied).toBe(true);
      expect(ui.pauses).toBe(1);
      expect(ui.input.navigation.following).toBe(false);
      expect(ui.root.attributes.has("data-haiyun-202-seat")).toBe(true);
      expect(stand.hidden).toBe(false);
      expect(exit.hidden).toBe(true);
      stand.onclick?.();
      expect(hud.occupied).toBe(false);
      expect(game.snapshot()).toEqual(aisle);
      expect(ui.pauses).toBe(2);
      expect(ui.root.attributes.has("data-haiyun-202-seat")).toBe(false);
      expect(stand.hidden).toBe(true);
      expect(seatButton.hidden).toBe(true);
      expect(exit.hidden).toBe(false);
      expect(exit.textContent).toBe(label);
      exit.onclick?.();
      expect(routes.at(-1)).toEqual({ target: haiyun202Doors[other].outside, walked: false });
      expect(ui.wakes).toBe(4);
    }));
}

test("202 keyboard uses the actual aisle and consumes repeated E and Escape without toggling", () =>
  withHud(({ game, hud, key, position, stand, input, confirmed }) => {
    input.classWalk.phase = "idle";
    position(haiyun202Doors.stairs.inside);
    expect(key("KeyE")).toEqual({ handled: false, prevented: false });
    position(haiyun202Seats.aisle.approach, 1);
    expect(key("KeyE")).toEqual({ handled: false, prevented: false });
    position(haiyun202Seats.aisle.approach);
    expect(key("Escape")).toEqual({ handled: false, prevented: false });
    expect(key("KeyE", true)).toEqual({ handled: true, prevented: true });
    expect(hud.occupied).toBe(false);
    const aisle = { ...game.player };
    expect(key("KeyE")).toEqual({ handled: true, prevented: true });
    expect(hud.occupied).toBe(true);
    expect(stand.attributes.get("aria-keyshortcuts")).toBe("E Escape");
    expect(key("Escape", true)).toEqual({ handled: true, prevented: true });
    expect(hud.occupied).toBe(true);
    expect(key("Escape")).toEqual({ handled: true, prevented: true });
    expect(hud.occupied).toBe(false);
    expect(game.player).toEqual(aisle);
    expect(confirmed).toEqual(["aisle"]);
  }));

test("202 controls stay hidden in 201 and while a dialog or disabled state blocks play", () =>
  withHud(({ hud, panel, key, windowSeat, position, documentStub, routes, confirmed }) => {
    const [x, z] = along(haiyun, -8.85, -10.6);
    position({ x, z });
    expect(panel.hidden).toBe(true);
    position(haiyun202Seats.window.approach);
    documentStub.modal = true;
    hud.update(true);
    expect(panel.hidden).toBe(true);
    expect(key("KeyE")).toEqual({ handled: false, prevented: false });
    expect(hud.interact()).toBe(false);
    windowSeat.onclick?.();
    documentStub.modal = false;
    hud.update(false);
    expect(panel.hidden).toBe(true);
    expect(hud.interact()).toBe(false);
    expect(routes).toEqual([]);
    expect(confirmed).toEqual([]);
    hud.update(true);
    expect(hud.interact()).toBe(true);
    expect(hud.leave()).toBe(true);
    expect(hud.leave()).toBe(false);
  }));
