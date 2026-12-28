import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { Game } from "../src/pages/home/game";
import { createHaiyunDining } from "../src/pages/home/haiyun-dining-hud";
import { haiyunChair, haiyunCounter, haiyunTrayPath } from "../src/pages/home/haiyun-table";
import type { Input } from "../src/pages/home/hud";
import { worldSections } from "../src/pages/home/scenery";

class StubElement extends EventTarget {
  id = "";
  innerHTML = "";
  textContent = "";
  hidden = false;
  open = false;
  isConnected = true;
  value = "";
  style: { transform?: string } = {};
  attributes = new Set<string>();
  children = new Map<string, StubElement>();
  onclick?: () => void;

  setAttribute(name: string) {
    this.attributes.add(name);
  }
  toggleAttribute(name: string, enabled: boolean) {
    return enabled ? !!this.attributes.add(name) : this.attributes.delete(name);
  }
  append(node: StubElement) {
    this.children.set(node.id, node);
    this.dispatchEvent(new Event("append"));
  }
  querySelector(selector: string) {
    if (selector === "input:checked") return this.value ? { value: this.value } : null;
    let child = this.children.get(selector);
    if (!child) {
      child = new StubElement();
      this.children.set(selector, child);
    }
    return child;
  }
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  }
  remove() {
    this.isConnected = false;
  }
  closest() {
    return this.hidden ? this : null;
  }
  focus() {}
}

test("right door, counter order, window seat and pickup follow one collision-checked visit", async () => {
  const hud = new StubElement();
  const body = new StubElement();
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      hidden: false,
      body,
      getElementById: () => hud,
      createElement: (tag: string) => (tag === "canvas" ? canvas : new StubElement()),
      querySelector: () => [...body.children.values()].find((node) => node.open) ?? null,
    },
  });
  try {
    const game = new Game();
    const scene = new Scene();
    for (const _ of worldSections(scene, game, false, new CanvasTexture(canvas))) {
      // Use the production hall, furniture and collisions.
    }
    const input = { pauseVisit() {}, notify() {}, navigation: { following: true } };
    const dining = createHaiyunDining(game, input as unknown as Input, scene, () => {});
    const panel = hud.children.get("haiyunDining")!;
    const status = panel.children.get("#haiyunDiningStatus")!;
    const action = panel.children.get("#haiyunDiningAction")!;
    const stand = panel.children.get("#haiyunDiningStand")!;
    const marker = scene.getObjectByName("Haiyun · dining route waypoint")!;
    const key = (code: string) =>
      Object.assign(new Event("keydown", { cancelable: true }), {
        code,
        repeat: false,
      }) as KeyboardEvent;
    const start = { x: 1084.25, z: -337 };
    expect(game.walkTo(start, 0)).toBe(true);
    dining.update(0, true);
    expect(panel.hidden).toBe(false);
    expect(status.textContent).toContain("从右门进一楼");
    expect(dining.interact()).toBe(false);
    expect(game.walkTo({ x: 1084.25, z: -344.15 }, 0)).toBe(true);
    dining.update(0, true);
    expect(marker.visible).toBe(true);
    expect(marker.position.x).toBeCloseTo(1048.5);
    expect(marker.position.z).toBeCloseTo(-344.15);

    expect(game.walkTo({ x: 1068.19, z: -356.16 }, 0)).toBe(true);
    dining.update(0, true);
    expect(dining.interact()).toBe(false);
    expect(marker.visible).toBe(true);
    expect(game.walkTo(haiyunCounter, haiyunCounter.yaw)).toBe(true);
    game.view = haiyunCounter.yaw;
    dining.update(0, true);
    expect(action.textContent).toBe("游戏点餐");
    expect(action.hidden).toBe(false);

    async function order() {
      const mounted = new Promise<void>((resolve) => {
        body.addEventListener("append", () => resolve(), { once: true });
      });
      const event = key("KeyE");
      expect(dining.key(event)).toBe(true);
      expect(event.defaultPrevented).toBe(true);
      await mounted;
      const menu = body.children.get("haiyunMeal")!;
      expect(menu.open).toBe(true);
      const form = menu.children.get("form")!;
      form.value = "rice";
      form.dispatchEvent(new Event("submit", { cancelable: true }));
      expect(menu.open).toBe(false);
      expect(dining.carrying).toBe(true);
    }
    await order();
    const tray = dining.heldTray!;
    expect(tray.name).toBe("Haiyun · meal tray");
    expect(dining.tableTray).toBeUndefined();
    expect(marker.visible).toBe(true);
    expect(marker.position.x).toBeCloseTo(haiyunTrayPath[1]!.x);
    expect(marker.position.z).toBeCloseTo(haiyunTrayPath[1]!.z);
    expect(game.walkTo(haiyunChair.approach, 0)).toBe(true);
    const savedStand = { ...game.player };
    dining.update(0, true);
    expect(action.textContent).toBe("靠窗坐下");
    expect(dining.interact()).toBe(true);
    expect(dining.chair).toBe(haiyunChair);
    expect(game.roomView).toBe(true);
    expect(game.snapshot().player).toEqual(savedStand);
    expect(dining.carrying).toBe(false);
    expect(dining.tableTray).toBe(tray);
    expect(tray.position.toArray()).toEqual([
      haiyunChair.table.x,
      haiyunChair.table.y,
      haiyunChair.table.z,
    ]);
    expect(action.textContent).toBe("用餐");
    expect(dining.key(key("KeyE"))).toBe(true);
    expect(dining.animated).toBe(true);
    dining.update(0.5, true);
    expect(dining.animated).toBe(true);
    dining.update(1.5, true);
    expect(dining.animated).toBe(false);
    expect(status.textContent).toBe("用餐完毕");
    expect(stand.textContent).toBe("起身收盘");
    stand.onclick?.();
    expect(game.player).toEqual(savedStand);
    expect(game.roomView).toBe(false);
    expect(tray.parent).toBeNull();
    expect(dining.tableTray).toBeUndefined();
    expect(status.textContent).toContain("已收盘");
    expect(input.navigation.following).toBe(true);

    expect(game.walkTo(haiyunCounter, haiyunCounter.yaw)).toBe(true);
    game.view = haiyunCounter.yaw;
    dining.update(0, true);
    await order();
    panel.children.get("#haiyunDiningCancel")!.onclick?.();
    expect(dining.carrying).toBe(false);
    expect(dining.heldTray).toBeUndefined();
    await order();
    const leavingTray = dining.heldTray!;
    expect(game.walkTo(start, 0)).toBe(true);
    dining.update(0, true);
    expect(leavingTray.parent).toBeNull();
    expect(dining.carrying).toBe(false);
    dining.reset();
    expect(panel.hidden).toBe(true);
    expect(marker.visible).toBe(false);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
