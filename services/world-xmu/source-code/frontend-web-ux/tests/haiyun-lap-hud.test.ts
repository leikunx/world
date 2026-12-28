import { expect, test } from "bun:test";
import type { Game } from "../src/pages/home/game";
import { createHaiyunLapHud } from "../src/pages/home/haiyun-lap-hud";
import type { HaiyunLapResult } from "../src/pages/home/haiyun-lap";
import { sportsPoint } from "../src/pages/home/haiyun-sports-grade";
import type { Input } from "../src/pages/home/hud";

class StubElement {
  id = "";
  innerHTML = "";
  hidden = false;
  disabled = false;
  textContent = "";
  value = 0;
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

// Match the middle painted lane of 321 using its two tangents and bends.
const centre = 42.23;
const south = 214.45;
const north = 284.35;
const radius = 28.455;
const straight = north - south;
const bend = Math.PI * radius;
const length = 2 * (straight + bend);
const steps = Math.ceil(length / 0.65);

function lane(distance: number): [number, number] {
  const s = distance % length;
  if (s < straight) return sportsPoint(centre - radius, south + s);
  if (s < straight + bend) {
    const angle = (s - straight) / radius;
    return sportsPoint(centre - radius * Math.cos(angle), north + radius * Math.sin(angle));
  }
  if (s < 2 * straight + bend) return sportsPoint(centre + radius, north - (s - straight - bend));
  const angle = (s - 2 * straight - bend) / radius;
  return sportsPoint(centre + radius * Math.cos(angle), south - radius * Math.sin(angle));
}

test("track HUD times valid laps, preserves the preceding result and saves only on request", async () => {
  const hud = new StubElement();
  const documentStub = Object.assign(new EventTarget(), {
    hidden: false,
    getElementById: () => hud,
    createElement: () => new StubElement(),
    querySelector: () => null,
  });
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: documentStub });
  try {
    const walker = {
      player: { x: 0, z: 0, yaw: 0 },
      walkingOnGround: true,
      falling: false,
      underground: false,
      onOverpass: false,
      relocations: 0,
    };
    const captures: HaiyunLapResult[] = [];
    const notices: string[] = [];
    let finishCapture: ((success: boolean) => void) | undefined;
    const input = { pauseVisit() {}, notify: (notice: string) => notices.push(notice) };
    const controller = createHaiyunLapHud(
      walker as unknown as Game,
      input as unknown as Input,
      () => {},
      (result) => {
        captures.push(result);
        return new Promise<boolean>((resolve) => {
          finishCapture = resolve;
        });
      },
    );
    const panel = hud.querySelector("#haiyunLap");
    const start = panel.querySelector("#haiyunLapStart");
    const cancel = panel.querySelector("#haiyunLapCancel");
    const photo = panel.querySelector("#haiyunLapPhoto");
    const time = panel.querySelector("#haiyunLapElapsed");
    const delta = panel.querySelector("#haiyunLapDelta");
    const progress = panel.querySelector("#haiyunLapProgress");
    const status = panel.querySelector("#haiyunLapStatus");

    function move(point: [number, number], at: number) {
      [walker.player.x, walker.player.z] = point;
      controller.update(at, true);
    }

    function fullLap(millisecondsPerStep: number) {
      const now = performance.now();
      for (let index = 1; index <= steps; index++) {
        move(lane((length * index) / steps), now + index * millisecondsPerStep);
        if (index === Math.floor(steps / 2)) {
          expect(panel.dataset.phase).toBe("running");
          expect(progress.value).toBeCloseTo(0.5, 2);
        }
      }
      expect(panel.dataset.phase).toBe("complete");
      expect(status.textContent).toBe("一圈完成");
      expect(photo.hidden).toBe(false);
      expect(time.textContent).toMatch(/^\d{2}:\d{2}\.\d{2}$/);
      expect(controller.active).toBe(false);
    }

    controller.update(performance.now(), true);
    expect(panel.hidden).toBe(true);
    expect(controller.interact()).toBe(false);
    move(lane(0), performance.now());
    expect(panel.hidden).toBe(false);
    expect(start.hidden).toBe(false);
    expect(photo.hidden).toBe(true);
    const event = Object.assign(new Event("keydown", { cancelable: true }), {
      code: "KeyE",
      repeat: false,
    }) as KeyboardEvent;
    expect(controller.key(event)).toBe(true);
    expect(event.defaultPrevented).toBe(true);
    expect(controller.active).toBe(true);
    expect(photo.hidden).toBe(true);
    fullLap(110);
    expect(delta.textContent).toBe("首圈已记录");
    expect(captures).toEqual([]);

    photo.onclick?.();
    photo.onclick?.();
    expect(captures).toHaveLength(1);
    expect(captures[0]!.elapsedMs).toBeCloseTo(steps * 110, -2);
    expect(photo.disabled).toBe(true);
    finishCapture?.(false);
    await Promise.resolve();
    expect(photo.disabled).toBe(false);
    expect(notices.pop()).toContain("无法保存纪念照");

    start.onclick?.();
    expect(cancel.hidden).toBe(false);
    cancel.onclick?.();
    expect(controller.active).toBe(false);
    expect(photo.hidden).toBe(true);
    start.onclick?.();
    walker.walkingOnGround = false;
    controller.update(performance.now(), true);
    expect(panel.hidden).toBe(true);
    expect(notices.pop()).toContain("本圈未计入");
    walker.walkingOnGround = true;
    controller.update(performance.now(), true);
    expect(panel.dataset.phase).toBe("invalid");
    expect(photo.hidden).toBe(true);

    expect(controller.interact()).toBe(true);
    fullLap(88);
    expect(delta.textContent).toMatch(/^比上圈快 \d+\.\d{2} 秒$/);
    photo.onclick?.();
    expect(captures).toHaveLength(2);
    expect(captures[1]!.deltaMs).toBeCloseTo(steps * (88 - 110), -2);
    finishCapture?.(true);
    await Promise.resolve();
    expect(notices).toEqual([]);

    expect(controller.interact()).toBe(true);
    documentStub.hidden = true;
    documentStub.dispatchEvent(new Event("visibilitychange"));
    expect(controller.active).toBe(false);
    expect(panel.hidden).toBe(true);
    controller.reset();
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
