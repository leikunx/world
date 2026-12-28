import { expect, test } from "bun:test";
import { teachingGate } from "../src/pages/home/east-plan";
import { Game, type Point } from "../src/pages/home/game";
import { gatePoint } from "../src/pages/home/gates";
import { createHaiyunClassWalkHud } from "../src/pages/home/haiyun-class-walk-hud";
import { haiyun202Doors, haiyun202Seats } from "../src/pages/home/haiyun-classroom-seating";
import { along, haiyun } from "../src/pages/home/public-places";

class StubElement {
  id = "";
  hidden = false;
  innerHTML = "";
  textContent = "";
  dataset: Record<string, string> = {};
  children = new Map<string, StubElement>();
  onclick?: () => void;

  append(child: StubElement) {
    this.children.set("#" + child.id, child);
  }
  querySelector(selector: string) {
    if (!this.children.has(selector)) this.children.set(selector, new StubElement());
    return this.children.get(selector)!;
  }
  setAttribute() {}
}

const station = { x: 974.53, z: 460.88 };
const floorY = haiyun.floor + haiyun.rise;
const [hallX, hallZ] = along(haiyun, 0, -2);

function withHud(run: (fixture: ReturnType<typeof setupHud>) => void) {
  const root = new StubElement();
  const documentStub = {
    hidden: false,
    modal: false,
    map: false,
    getElementById: () => root,
    createElement: () => new StubElement(),
    querySelector: (selector: string) =>
      (documentStub.modal && selector.includes("dialog[open]")) ||
      (documentStub.map && selector.includes("#compact:not([hidden])"))
        ? new StubElement()
        : null,
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: documentStub });
  try {
    run(setupHud(root, documentStub));
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

function setupHud(root: StubElement, documentStub: { modal: boolean; map: boolean }) {
  const game = new Game();
  let support = { y: 10.5, floor: 0 };
  Object.defineProperty(game, "footSupport", { get: () => support });
  let wakes = 0;
  const hud = createHaiyunClassWalkHud(game, () => wakes++);
  const panel = root.querySelector("#haiyunClassWalk");
  const status = panel.querySelector("#haiyunClassWalkStatus");
  const start = panel.querySelector("#haiyunClassWalkStart");
  const cancel = panel.querySelector("#haiyunClassWalkCancel");
  const dismiss = panel.querySelector("#haiyunClassWalkDismiss");

  function setPosition(to: Point, floor = 0) {
    game.player = { x: to.x, z: to.z, yaw: game.player.yaw };
    support = { y: [10.5, haiyun.floor, floorY][floor]!, floor };
  }

  // Feed the actual detector sub-metre samples. Physical clearance is covered
  // by the separate route and classroom seating tests.
  function walk(to: Point, floor = 0) {
    const from = game.player;
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.8) || 1;
    for (let index = 1; index <= steps; index++) {
      const t = index / steps;
      setPosition({ x: from.x + t * (to.x - from.x), z: from.z + t * (to.z - from.z) }, floor);
      hud.update(true);
    }
  }

  return {
    game,
    hud,
    panel,
    status,
    start,
    cancel,
    dismiss,
    documentStub,
    setPosition,
    walk,
    get wakes() {
      return wakes;
    },
  };
}

for (const [entry, choice, exit, entryName, seatName, exitName] of [
  ["stairs", "window", "gallery", "楼梯口", "靠窗座", "连廊门"],
  ["gallery", "aisle", "stairs", "连廊门", "靠过道座", "楼梯口"],
] as const) {
  test(`challenge HUD recaps the ${choice} seat and actual doors`, () =>
    withHud((ui) => {
      const { game, hud, status, panel, start, cancel, dismiss, setPosition, walk } = ui;
      hud.update(true);
      expect(panel.hidden).toBe(true);
      expect(hud.phase).toBe("idle");
      setPosition({ x: 964.9, z: 469.59 });
      hud.update(true);
      expect(panel.hidden).toBe(true);
      setPosition(station);
      hud.update(true);
      expect(panel.hidden).toBe(false);
      expect(start.hidden).toBe(false);
      expect(hud.phase).toBe("idle");
      expect(status.textContent).toContain("游戏挑战");
      ui.documentStub.modal = true;
      hud.update(true);
      expect(panel.hidden).toBe(true);
      start.onclick?.();
      expect(hud.active).toBe(false);
      ui.documentStub.modal = false;
      ui.documentStub.map = true;
      hud.update(true);
      expect(panel.hidden).toBe(true);
      ui.documentStub.map = false;
      hud.update(true);
      start.onclick?.();
      expect(hud.active).toBe(true);
      expect(start.hidden).toBe(true);
      expect(cancel.hidden).toBe(false);
      expect(status.textContent).toContain("斑马线");

      walk(gatePoint(teachingGate, 0, 23));
      walk(gatePoint(teachingGate, 0, -1));
      expect(panel.dataset.phase).toBe("teaching");
      expect(status.textContent).toContain("海韵教学楼");
      walk({ x: hallX, z: hallZ }, 1);
      expect(panel.dataset.phase).toBe("room");
      expect(status.textContent).toContain("中央楼梯");

      const door = haiyun202Doors[entry];
      walk(door.outside, 2);
      walk(door.inside, 2);
      expect(panel.dataset.phase).toBe("seat");
      expect(status.textContent).toContain("靠窗或靠过道");
      expect(hud.confirmSeat(choice)).toBe(false);
      expect(hud.phase).toBe("seat");
      walk(haiyun202Seats[choice].approach, 2);
      game.occupy({ ...haiyun202Seats[choice].seat, y: floorY }, 0, 0);
      expect(game.seated).toBe(true);
      expect(hud.confirmSeat(choice)).toBe(true);
      hud.update(true);
      expect(status.textContent).toBe(`已坐到${seatName}。起身后，从${exitName}离开 202。`);

      game.standUp();
      hud.update(true);
      expect(status.textContent).toBe(`已坐到${seatName}。从${exitName}离开 202。`);
      walk(door.inside, 2);
      walk(door.outside, 2);
      expect(hud.phase).toBe("exit");
      walk(door.inside, 2);
      walk(haiyun202Doors[exit].inside, 2);
      walk(haiyun202Doors[exit].outside, 2);
      expect(hud.phase).toBe("complete");
      expect(hud.active).toBe(false);
      expect(cancel.hidden).toBe(true);
      expect(dismiss.hidden).toBe(false);
      expect(status.textContent).toContain(
        `由${entryName}进入 202，坐在${seatName}，从${exitName}离开。`,
      );
      dismiss.onclick?.();
      hud.update(true);
      expect(hud.phase).toBe("idle");
      expect(panel.hidden).toBe(true);
      expect(ui.wakes).toBe(3);
    }));
}

test("cancellation and reset leave the challenge ready for a new start", () =>
  withHud((ui) => {
    const { game, hud, status, panel, start, cancel, dismiss, setPosition, walk } = ui;
    setPosition(station);
    hud.update(true);
    start.onclick?.();
    walk(gatePoint(teachingGate, 0, 17));
    cancel.onclick?.();
    expect(hud.phase).toBe("cancelled");
    expect(panel.hidden).toBe(true);

    setPosition(station);
    hud.update(true);
    start.onclick?.();
    game.relocations++;
    hud.update(false);
    expect(hud.active).toBe(false);
    expect(panel.hidden).toBe(true);
    hud.update(true);
    expect(status.textContent).toContain("位置已切换");
    expect(dismiss.hidden).toBe(false);

    start.onclick?.();
    game.biking = true;
    hud.update(true);
    expect(hud.phase).toBe("cancelled");
    expect(status.textContent).toContain("步行已中断");
    expect(start.hidden).toBe(true);
    expect(dismiss.hidden).toBe(false);
    hud.reset();
    expect(hud.phase).toBe("idle");
    expect(panel.hidden).toBe(true);

    game.biking = false;
    hud.update(true);
    expect(panel.hidden).toBe(false);
    expect(start.hidden).toBe(false);
    expect(dismiss.hidden).toBe(true);
    expect(status.textContent).toContain("游戏挑战");
  }));
