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
  expect(guide.statusMessage).toContain("按住前进");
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

test("a blocked route becomes available after the coach leaves and waits for manual follow", () => {
  const game = new Game();
  const end = { x: game.player.x + 3, z: game.player.z };
  const guide = new WalkingGuide(game, end);
  settle(guide);
  guide.toggleFollow();
  const start = { ...game.player };
  let occupied = true;
  let probes = 0;
  game.busAt = (x, z, r) => {
    probes++;
    return occupied && distance({ x, z }, start) + r > 1.4;
  };
  const messages = new Set<string>();
  let elapsed = 0;
  while (guide.following && elapsed < 8) {
    const input = guide.steer(0, 1, dt, true);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
    if (guide.statusMessage) messages.add(guide.statusMessage);
    guide.update(elapsed * 1000);
    elapsed += dt;
  }
  expect(messages).toContain("公交占道 · 按住前进尝试绕行");
  expect(messages).toContain("前路受阻，正在查找步行绕路");
  expect(guide.statusMessage).toBe("已退出跟随，请等公交让出通道");
  expect(guide.aim).toBeUndefined();
  expect(guide.following).toBe(false);
  expect(distance(game.player, start)).toBeLessThan(0.001);
  expect(elapsed).toBeLessThan(7);
  const before = probes;
  for (let now = 8000; now <= 12000; now += 50) {
    guide.update(now);
    expect(guide.state).toBe("direct");
  }
  expect(probes - before).toBeGreaterThan(0);
  expect(probes - before).toBeLessThanOrEqual(9);
  occupied = false;
  guide.update(12500);
  settle(guide);
  expect(guide.statusMessage).toBeUndefined();
  expect(guide.following).toBe(false);
  expect(guide.steer(0, 1, dt, false)).toBeUndefined();
  expect(distance(game.player, start)).toBeLessThan(0.001);
  guide.toggleFollow();
  expect(guide.following).toBe(true);
});

test("moving two metres toward the open side renews a blocked route while the coach still waits", () => {
  const game = new Game();
  const start = { ...game.player };
  const end = { x: start.x + 3, z: start.z };
  const guide = new WalkingGuide(game, end);
  settle(guide);
  guide.toggleFollow();
  let leaveRoom = false;
  game.busAt = (x, z, r) =>
    leaveRoom
      ? x > start.x + 0.5 - r && x < start.x + 1.8 + r && Math.abs(z - start.z) < 0.75 + r
      : distance({ x, z }, start) + r > 1.4;
  for (let i = 0; i < 8 / dt && guide.following; i++) {
    const input = guide.steer(0, 1, dt, false);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
    guide.update(i * dt * 1000);
  }
  expect(guide.state).toBe("direct");
  leaveRoom = true;
  guide.update(8000);
  expect(guide.state).toBe("direct");
  game.view = -Math.PI / 2;
  for (let i = 0; distance(game.player, start) < 2.12 && i < 120; i++)
    game.tick(dt, 0, 1, false, false);
  expect(distance(game.player, start)).toBeGreaterThan(2);
  expect(distance(game.player, start)).toBeLessThan(3);
  guide.update(8100);
  settle(guide);
  expect(guide.following).toBe(false);
  expect(guide.statusMessage).toBeUndefined();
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
  let probes = 0;
  game.busAt = () => {
    probes++;
    return false;
  };
  for (let now = 8000; now < 45000; now += 100) guide.update(now);
  expect(probes).toBe(0);
  expect(guide.state).toBe("direct");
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
