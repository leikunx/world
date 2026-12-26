import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene } from "three";
import { artsBuildings } from "../src/pages/home/arts";
import { frame, north } from "../src/pages/home/arts/axes";
import { Campus } from "../src/pages/home/campus";
import { follow, chaseState } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";

function run(fps: number, reduced: boolean) {
  const g = new Game();
  const c = new Campus(new Scene(), g, true);
  c.sign = () => {};
  artsBuildings(c);
  const camera = new PerspectiveCamera(61, 1360 / 820, 0.19, 2400);
  const chase = chaseState({ matches: reduced });
  g.character = "changfeng";
  const shot = (forward: number) => {
    g.tick(1 / fps, 0, forward, false, false);
    follow(g, camera, chase, 1 / fps);
    return {
      z: g.player.z,
      eye: camera.position.y,
      cx: camera.position.x,
      cz: camera.position.z,
      height: g.walkCameraHeight(),
      distance: Math.hypot(camera.position.x - g.player.x, camera.position.z - g.player.z),
    };
  };
  return { g, shot };
}

for (const fps of [30, 60]) {
  test(
    "walk off the last curved stone to the forecourt without a third-person lift at " +
      fps +
      " fps",
    () => {
      const { g, shot } = run(fps, true);
      expect(g.teleport({ x: 449.3, z: 406.4 }, 0.491418245594, 0.025)).toBe(true);
      const frames: ReturnType<typeof shot>[] = [];
      for (let i = 0; i < fps * 4 && g.player.z > 402; i++) {
        if (!g.roomView && g.footSupport?.deck.count) g.changeView();
        const frame = shot(1);
        if (g.roomView) frames.push(frame);
      }
      expect(g.roomView).toBe(true);
      expect(g.height).toBeGreaterThan(17.65);
      for (let i = 0; i < fps * 5 && g.player.z < 405.8; i++) frames.push(shot(-1));
      expect(g.player.z).toBeGreaterThan(405.7);
      for (let i = 0; i < fps; i++) frames.push(shot(0));
      expect(g.height).toBeCloseTo(17, 5);
      expect(frames.at(-1)!.eye).toBeCloseTo(18.62, 3);
      expect(Math.max(...frames.map((f) => f.distance))).toBeLessThan(0.001);
      expect(Math.max(...frames.map((f) => Math.abs(f.eye - f.height - 1.62)))).toBeLessThan(0.14);
      const jerk = frames
        .slice(2)
        .map((f, i) => Math.abs(f.eye - 2 * frames[i + 1]!.eye + frames[i]!.eye));
      expect(Math.max(...jerk)).toBeLessThan(0.02);
    },
  );

  test(
    "reduced motion keeps the camera boom continuous at the A stair doorway at " + fps + " fps",
    () => {
      const { g, shot } = run(fps, true);
      expect(g.teleport({ x: 486.339006, z: 378.695563 }, -0.048, -0.23019, 2)).toBe(true);
      for (let i = 0; i < fps; i++) shot(0);
      g.pitch = -0.23019;
      const frames: ReturnType<typeof shot>[] = [];
      for (let i = 0; i < fps * 4 && g.player.z > 373; i++) frames.push(shot(1));
      expect(g.height).toBeGreaterThan(23.2);
      const expansion = frames.slice(1).map((f, i) => f.distance - frames[i]!.distance);
      expect(Math.max(...expansion)).toBeLessThanOrEqual(13 / fps + 0.001);
    },
  );
}

test("416 · the sea glazing and its backing stop a pedestrian and the camera below the cafe", () => {
  const { g, shot } = run(60, true);
  const floors = g.walks!;
  for (const [x, z] of [
    [487.3073, 434.8669],
    [494.6, 436.83],
  ] as const) {
    expect(floors.camera(x, z, 18.65)).toBe(true);
    expect(floors.blocked(x, z, 17.04, 18.78, 0.34)).toBe(true);
  }
  expect(floors.camera(493.8749, 434.4269, 27.5)).toBe(false);

  const at = { x: 495.0927, z: 438.4922 };
  const normal = (x: number, z: number) =>
    (x - 494.632) * Math.sin(0.232396) + (z - 436.5459) * Math.cos(0.232396);
  expect(g.walkTo(at, Math.PI - 0.232396, 0.04)).toBe(true);
  expect(g.player.x).toBeCloseTo(at.x, 4);
  for (let i = 0; i < 60; i++) {
    const { cx, cz } = shot(0);
    expect(normal(cx, cz)).toBeGreaterThan(0.71);
  }
  g.view = -0.232396;
  for (let i = 0; i < 60; i++) {
    shot(1);
    expect(normal(g.player.x, g.player.z)).toBeGreaterThan(0.91);
  }
  expect(normal(g.player.x, g.player.z)).toBeLessThan(1.5);
});

test("418 · the garden plinth is solid only below the lower courtyard and clear of A's recessed steps", () => {
  const { g } = run(30, false);
  const walks = g.walks!;
  for (const [x, z] of [
    [450.187, 362.021],
    [446.218, 367.968],
  ] as const) {
    expect(walks.camera(x, z, 18.65)).toBe(true);
    expect(walks.blocked(x, z, 17.04, 18.78, 0.34)).toBe(true);
    expect(walks.sample(x, z, 2)?.y).toBeCloseTo(22.28, 3);
  }
  const p = frame(north, -27.9, -28.4);
  expect(walks.blocked(p.x, p.z, 22.32, 24.06, 0.34)).toBe(false);
  expect(g.teleport(p, 0, 0, 2)).toBe(true);
  expect(g.height).toBeCloseTo(22.28, 3);
  const steps = frame(north, -5.67, -19.1);
  expect(walks.sample(steps.x, steps.z, 2)?.y).toBeCloseTo(21.86, 3);
  expect(walks.blocked(steps.x, steps.z, 21.9, 23.64, 0.34)).toBe(false);
});
