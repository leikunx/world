import { expect, test } from "bun:test";
import { PerspectiveCamera } from "three";
import { setupPlay } from "../play";
import { findPlace, saveKey } from "../places";
import { indoors, foyerFloor } from "../entrance-floor";
import { gameGround } from "./ground";

test("Dewang walk, sliding door, persisted room and return to forecourt", async () => {
  const { model } = await gameGround();
  model.userData.foyer = true;
  const camera = new PerspectiveCamera();

  const storage = new Map<string, string>();
  const button = {
    querySelector: () => ({}),
    querySelectorAll: () => [],
    style: {},
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {} },
  };
  const globals = {
    document: Object.assign(new EventTarget(), { body: button, querySelector: () => button }),
    window: new EventTarget(),
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
    },
  };
  const saved = Object.keys(globals).map(
    (k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)] as const,
  );
  try {
    for (const [k, value] of Object.entries(globals))
      Object.defineProperty(globalThis, k, { value, configurable: true });
    let tick: FrameRequestCallback | undefined;
    const frames = {
      visible: true,
      draw() {},
      animate(cb: FrameRequestCallback) {
        tick = cb;
      },
      cancel() {
        tick = undefined;
      },
    } as unknown as Parameters<typeof setupPlay>[4];
    const game = setupPlay(
      model,
      camera,
      {},
      new EventTarget() as HTMLCanvasElement,
      frames,
      () => {},
      () => {},
      button as unknown as HTMLElement,
    );
    let now = performance.now();
    function move(code: string, frames: number) {
      const key = (type: string) => globals.window.dispatchEvent(
        Object.assign(new Event(type, { cancelable: true }), { code }),
      );
      key("keydown");
      for (let i = 0; i < frames; i++) tick?.(now += 40);
      key("keyup");
      tick?.(now += 40);
    }
    game.place(findPlace("library")!);
    move("KeyW", 160);
    expect(game.pose().z).toBeCloseTo(138.1, 0);
    expect(indoors(game.pose())).toBe(false);
    game.command("door");
    move("KeyW", 38);
    expect(indoors(game.pose())).toBe(true);
    expect(camera.position.y).toBeCloseTo(foyerFloor + 1.9, 1);
    const saved = game.snapshot();
    game();
    expect(JSON.parse(storage.get(saveKey)!)).toMatchObject(saved);
    game.resume();
    expect(game.snapshot()).toEqual(saved);
    now = performance.now();
    move("KeyS", 115);
    expect(game.pose().z).toBeGreaterThan(151);
    move("KeyW", 120);
    expect(game.pose().z).toBeCloseTo(138.1, 0);
    expect(indoors(game.pose())).toBe(false);
    game();
  } finally {
    for (const [k, d] of saved)
      if (d) Object.defineProperty(globalThis, k, d);
      else Reflect.deleteProperty(globalThis, k);
  }
}, 30000);
