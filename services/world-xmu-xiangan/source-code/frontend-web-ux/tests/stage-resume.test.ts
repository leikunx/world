import { plan } from "../directions";
import { expect, test } from "bun:test";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeCampus } from "../terrain";
import { extendCampus } from "../extension";
import { MeshStandardMaterial, PerspectiveCamera } from "three";
import { setupPlay } from "../play";
import { musicStage } from "../music-stage";
import { saveKey } from "../places";
test("controller restores elevated saves and stops vehicles at the south road median", async () => {
  const { scene: model } = await new GLTFLoader().parseAsync(
    await Bun.file(new URL("../../../models/campus.glb", import.meta.url)).arrayBuffer(),
    "",
  );
  gradeCampus(model);
  musicStage(model);
  extendCampus(model, () => new MeshStandardMaterial());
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
    for (const [start, goal] of [
      [
        { x: 151, z: -248 },
        { x: 151, z: -205 },
      ],
      [
        { x: 0, z: -491 },
        { x: 0, z: -452 },
      ],
      [
        { x: 8, z: -491 },
        { x: 8, z: -452 },
      ],
    ]) {
      expect(await plan(start, goal, game.walkingGround, () => true, game.raisedWalk)).toEqual([
        goal,
      ]);
      expect(await plan(start, goal, game.walkingGround, () => false, game.raisedWalk)).toEqual([]);
    }
    expect(game.raisedWalk(0, -562)).toBe(false);
    for (const z of [-218, -233, -242, -245, -248]) {
      const pose = { mode: "walk", x: 151, z, yaw: Math.PI, pitch: 0.08 };
      storage.set(saveKey, JSON.stringify(pose));
      game.resume();
      expect(game.snapshot()).toMatchObject(pose);
      game.face(0.73, -0.11);
      game();
      const changed = { ...pose, yaw: 0.73, pitch: -0.11 };
      expect(JSON.parse(storage.get(saveKey)!)).toMatchObject(changed);
      game.resume();
      expect(game.snapshot()).toMatchObject(changed);
      game();
    }
    for (const mode of ["walk", "bike", "car"]) {
      storage.set(saveKey, JSON.stringify({ mode, x: 151, z: -197, yaw: 0 }));
      game.resume();
      const restored = game.snapshot();
      expect(restored).toMatchObject({ mode: "walk", x: 151, z: -197, yaw: 0 });
      game();
    }
    for (const mode of ["car", "bike", "walk"]) {
      for (const [x, z] of [
        [151, -173],
        [130, -173],
        [172, -173],
        [-8, -489],
        [0, -489.4],
        [8, -489.2],
        [0, -491],
        [3.6, -490.65],
        [0, -491.3],
      ]) {
        storage.set(saveKey, JSON.stringify({ mode, x, z, yaw: 0.12, pitch: 0.04 }));
        game.resume();
        expect(game.snapshot()).toMatchObject({
          mode: "walk",
          x,
          z: z < -491.05 || x === 3.6 ? -490 : z,
          yaw: 0.12,
          pitch: 0.04,
        });
        if (z === -173) {
          expect(camera.position.y).toBeCloseTo(15.99 + 1.9, 2);
        } else {
          expect(camera.position.y).toBeGreaterThan(23.9);
          expect(camera.position.y).toBeLessThan(24.3);
        }
        game();
      }
    }
    storage.set(saveKey, JSON.stringify({ mode: "walk", x: 0, z: -491.3, yaw: 0, floorY: 40.97 }));
    game.resume();
    expect(camera.position.y).toBeGreaterThan(42);
    game.face(0.23);
    game();
    // The legacy roof stood 1.75 m lower at the crown. Saving again must
    // persist the new elevation, and a second load must not add it twice.
    expect(JSON.parse(storage.get(saveKey)!).floorY).toBeCloseTo(42.72, 2);
    game.resume();
    expect(camera.position.y).toBeCloseTo(42.72 + 1.9, 2);
    game();
    function drive(code: string, n: number) {
      const key = (type: string) =>
        globals.window.dispatchEvent(
          Object.assign(new Event(type, { cancelable: true }), { code }),
        );
      key("keydown");
      const now = performance.now();
      for (let j = 1; j <= n; j++) tick?.(now + j * 40);
      key("keyup");
    }
    for (const mode of ["car", "bike"] as const) {
      const startX = 175 + (mode === "car" ? 1.5 : 0.8);
      storage.set(saveKey, JSON.stringify({ x: startX, z: -173, mode, yaw: -Math.PI / 2 }));
      game.resume();
      expect(game.snapshot()).toMatchObject({ x: startX, z: -173, mode: "walk" });
      game();
      game.enter({ x: startX, z: -173, yaw: 0, mode });
      game.face(-Math.PI / 2);
      expect(game.pose().yaw).toBeCloseTo(0, 5);
      game();
      game.enter({ x: 178, z: -173, yaw: -Math.PI / 2, mode });
      drive("KeyW", 35);
      const stopped = game.pose().x;
      const limit = 175 + (mode === "car" ? 2.07 : 1.02);
      expect(stopped).toBeGreaterThan(limit);
      expect(stopped).toBeLessThan(limit + 0.46);
      drive("KeyS", 10);
      expect(game.pose().x).toBeGreaterThan(stopped);
      game();
      const yaw = Math.atan2(400.495, 55.07);
      const x = -50 + 60 * Math.sin(yaw),
        z = 365 - 60 * Math.cos(yaw);
      const offset = (m: number) => ({ x: x + m * Math.cos(yaw), z: z + m * Math.sin(yaw) });
      storage.set(saveKey, JSON.stringify({ ...offset(0), yaw, mode }));
      game.resume();
      expect(game.snapshot()).toMatchObject({ x, z, yaw, mode: "walk" });
      game();
      game.enter({ ...offset(2.05), yaw, mode });
      game.face(yaw - Math.PI / 2);
      expect(game.pose().yaw).toBeCloseTo(yaw, 5);
      game.enter({ ...offset(7), yaw: yaw - Math.PI / 2, mode });
      drive("KeyW", 80);
      const dist = () => Math.hypot(game.pose().x - x, game.pose().z - z);
      const stop = dist();
      expect(stop).toBeGreaterThan(mode === "car" ? 3.1 : 2.06);
      expect(stop).toBeLessThan(mode === "car" ? 3.6 : 2.55);
      drive("KeyS", 20);
      expect(dist()).toBeGreaterThan(stop + 0.5);
      game();
    }
  } finally {
    for (const [k, d] of saved)
      if (d) Object.defineProperty(globalThis, k, d);
      else Reflect.deleteProperty(globalThis, k);
  }
});
