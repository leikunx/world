import { expect, test } from "bun:test";
import { Game, distance } from "../src/pages/home/game";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const coachStart = { x: -269.9, z: 181.8 };
const coachEnd = { x: -238, z: 203 };

function settle(guide: WalkingGuide) {
  for (let i = 0; i < 500 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
}

test("held forward yields to a short closure, and time at rest does not trigger a replan", () => {
  const game = new Game();
  expect(game.walkTo(coachStart, 0)).toBe(true);
  const guide = new WalkingGuide(game, coachEnd);
  settle(guide);
  guide.toggleFollow();
  const aim = guide.aim;
  game.busAt = (x, z, r) => Math.hypot(x - coachStart.x, z - coachStart.z) + r > 1.4;
  expect(guide.steer(0, 1, dt, false)).toEqual({ x: 0, y: 0 });
  expect(guide.statusMessage).toContain("稍等");
  for (let i = 0; i < 18 / dt; i++) {
    guide.steer(0, 0, dt, false);
    if (i % 5 === 0) guide.update();
  }
  expect(guide.aim).toBe(aim);
  expect(guide.following).toBe(true);
  expect(guide.statusMessage).toBeUndefined();
  game.busAt = () => false;
  expect(guide.steer(0, 1, dt, false)?.y).toBeCloseTo(1);
});

test("a continuously occupied passage prompts a replan and then ends follow", () => {
  const game = new Game();
  const end = { x: game.player.x + 3, z: game.player.z };
  const guide = new WalkingGuide(game, end);
  settle(guide);
  guide.toggleFollow();
  const start = { ...game.player };
  game.busAt = (x, z, r) => distance({ x, z }, start) + r > 1.4;
  const messages = new Set<string>();
  let elapsed = 0;
  while (guide.following && elapsed < 8) {
    const input = guide.steer(0, 1, dt, true);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
    if (guide.statusMessage) messages.add(guide.statusMessage);
    guide.update();
    elapsed += dt;
  }
  expect(messages).toContain("前方公交占道，稍等片刻");
  expect(messages).toContain("前路受阻，正在查找步行绕路");
  expect(guide.statusMessage).toBe("已退出跟随，请等公交让出通道");
  expect(guide.aim).toBeUndefined();
  expect(guide.following).toBe(false);
  expect(distance(game.player, start)).toBeLessThan(0.001);
  expect(elapsed).toBeLessThan(7);
});

test("a new row of coaches causes a live replan beyond the immediate shoulder", () => {
  const game = new Game();
  expect(game.walkTo(coachStart, 0)).toBe(true);
  const guide = new WalkingGuide(game, coachEnd);
  settle(guide);
  guide.toggleFollow();
  // Several parked coaches block the original crossing and the short bypass.
  const yaw = Math.atan2(coachEnd.z - coachStart.z, coachEnd.x - coachStart.x);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  game.busAt = (x, z, r) => {
    const a = x - coachStart.x;
    const b = z - coachStart.z;
    const along = a * c + b * s;
    const across = b * c - a * s;
    return along > 12 - r && along < 24 + r && Math.abs(across) < 7.5 + r;
  };
  let replanned = false;
  for (let i = 0; i < 12 / dt && guide.following && distance(game.player, coachEnd) > 1.65; i++) {
    const input = guide.steer(0, 1, dt, false);
    if (guide.statusMessage?.includes("绕路")) replanned = true;
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
    if (i % 5 === 0) guide.update();
    if (game.busAt(game.player.x, game.player.z, 0.339, 0)) throw new Error("Entered a coach");
  }
  expect(replanned).toBe(true);
  expect(guide.following).toBe(true);
  expect(distance(game.player, coachEnd)).toBeLessThan(1.65);
});

test("stalled movement without traffic gives a checked manual retreat direction", () => {
  const game = new Game();
  const start = { ...game.player };
  const end = { x: start.x + 3, z: start.z };
  const guide = new WalkingGuide(game, end);
  settle(guide);
  guide.toggleFollow();
  game.canTravel = () => false;
  for (let i = 0; i < 8 / dt && guide.following; i++) {
    const input = guide.steer(0, 1, dt, true);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
    guide.update();
  }
  expect(guide.following).toBe(false);
  expect(guide.statusMessage).toMatch(/已退出跟随，先向.+侧空处退开/);
  expect(distance(game.player, start)).toBe(0);
});

test("an exact arrival brakes inside 0.40 m and keeps a steady camera through braking", () => {
  const game = new Game();
  expect(game.walkTo(coachStart, 0)).toBe(true);
  const end = { x: coachStart.x + 10, z: coachStart.z };
  const guide = new WalkingGuide(game, end, true);
  settle(guide);
  guide.toggleFollow();
  game.view -= Math.PI / 2;
  const view = game.view;
  for (let i = 0; i < 8 / dt && distance(game.player, end) >= 0.4; i++) {
    const input = guide.steer(0, 1, dt, true);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
    if (i % 5 === 0) guide.update();
  }
  for (let i = 0; i < 1 / dt; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, end)).toBeLessThan(0.4);
  expect(game.view).toBe(view);
  expect(game.speed).toBe(0);
});
