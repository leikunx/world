import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { dongyuanCourt, dongyuanPoint } from "../src/pages/home/dongyuan-court";
import { type RallySide, type RallyStroke } from "../src/pages/home/dongyuan-rally";
import { dongyuanTennisSession } from "../src/pages/home/dongyuan-tennis";
import { Game, type Point } from "../src/pages/home/game";
import { GradedPaving } from "../src/pages/home/graded-paving";
import { dongyuan } from "../src/pages/home/net-courts";

const dt = 1 / 60;

function courtGame(at: Point) {
  const game = new Game();
  const campus = new Campus(new Scene(), game);
  dongyuan(campus, new GradedPaving(campus));
  expect(game.walkTo(at, 0)).toBe(true);
  expect(game.player).toMatchObject(at);
  return game;
}

function steer(game: Game, to: Point) {
  const dx = to.x - game.player.x;
  const dz = to.z - game.player.z;
  const distance = Math.hypot(dx, dz);
  game.view = Math.atan2(dx, -dz);
  game.manualView = 1.8;
  game.tick(dt, 0, distance > 0.12 ? Math.min(1, distance) : 0, false, false);
  return distance;
}

test("a walker joins practice at the meeting point, reaches the serve and plays a multi-hit rally", () => {
  const game = courtGame(dongyuanCourt.meeting);
  const originalRelocations = game.relocations;
  const session = dongyuanTennisSession(game);
  session.update(0, true);
  expect(session.practice()).toBe(true);
  expect(session.strike()).toBe(false);
  const start = session.frame()!;
  expect(start.timing).toBe("serve");
  const serve = session.stance(start)!;
  for (let i = 0; i < 250 && !session.inReach(serve); i++) steer(game, serve);
  expect(game.relocations).toBe(originalRelocations);
  expect(session.inReach(serve)).toBe(true);
  session.choose("left");
  expect(session.strike()).toBe(true);
  expect(session.frame()!.stroke?.aim).toBe("left");
  expect(session.strike()).toBe(false);
  let returns = 0;
  for (let i = 0; i < 950 && returns < 3; i++) {
    session.update(dt, true);
    const frame = session.frame()!;
    const target = session.stance(frame);
    if (target) steer(game, target);
    if (frame.timing === "swing" && frame.window?.sweet && session.strike()) returns++;
  }
  expect(returns).toBe(3);
  expect(session.frame()!.hits).toBe(7);
  for (let i = 0; i < 270; i++) session.update(dt, true);
  expect(session.frame()!.lastPoint?.reason).toBe("miss");
  expect(session.frame()!.timing).toBe("serve");
  expect(session.frame()!.best).toBe(8);
  const outside = dongyuanPoint(7.65, session.side * 7);
  for (let i = 0; i < 250 && session.available; i++) {
    steer(game, outside);
    session.update(dt, true);
  }
  expect(session.frame()).toBeUndefined();
  expect(session.available).toBe(false);
  expect(game.relocations).toBe(originalRelocations);
  expect(game.walkTo(dongyuanCourt.meeting, 0)).toBe(true);
  session.update(0, true);
  expect(session.practice()).toBe(true);
  session.update(0, false);
  expect(session.frame()).toBeUndefined();
  expect(session.available).toBe(false);
  expect(game.relocations).toBe(originalRelocations + 1);
});

test("return reach rejects a distant swing and keeps the full window at the marker", () => {
  const game = courtGame(dongyuanCourt.players[0]);
  const session = dongyuanTennisSession(game);
  session.update(0, true);
  expect(session.practice()).toBe(true);
  expect(session.strike()).toBe(true);
  let checked = 0;
  for (let i = 0; i < 360; i++) {
    session.update(dt, true);
    const frame = session.frame()!;
    if (frame.turn !== session.side || frame.timing !== "swing") {
      if (checked) break;
      continue;
    }
    const marker = session.stance(frame)!;
    if (!checked) {
      const ball = dongyuanPoint(frame.ball.u, frame.ball.v);
      const dx = marker.x - ball.x;
      const dz = marker.z - ball.z;
      const distance = Math.hypot(dx, dz);
      const offset = 1.44 / distance;
      Object.assign(game.player, { x: marker.x + dx * offset, z: marker.z + dz * offset });
      expect(session.inReach(marker)).toBe(true);
      expect(session.ballInReach(frame)).toBe(false);
      expect(session.strike()).toBe(false);
      expect(session.frame()).toEqual(frame);
    }
    Object.assign(game.player, marker);
    expect(session.ballInReach(frame)).toBe(true);
    checked++;
  }
  expect(checked).toBeGreaterThan(10);
});

test("paired players send only their accepted strokes after consent and leave without touching saves", () => {
  const inbox: Record<RallySide, unknown[]> = { [-1]: [], [1]: [] };
  const sent: RallyStroke[] = [];
  let connected = false;
  let pending = false;
  let invitations = 0;
  let closes = 0;
  const pair = (side: RallySide) => ({
    invite() {
      invitations++;
      pending = true;
    },
    leave() {
      closes++;
      connected = pending = false;
    },
    pending: () => pending,
    session: () => (connected ? { id: "local-test", side } : undefined),
    send(stroke: RallyStroke) {
      sent.push(stroke);
      inbox[side === -1 ? 1 : -1].push(stroke);
    },
    drain: () => inbox[side].splice(0),
  });
  const host = courtGame(dongyuanCourt.players[0]);
  const guest = courtGame(dongyuanCourt.players[1]);
  const a = dongyuanTennisSession(host, pair(-1));
  const b = dongyuanTennisSession(guest, pair(1));
  a.update(dt, true);
  b.update(dt, true);
  expect(a.practice()).toBe(true);
  expect(a.strike()).toBe(true);
  expect(sent).toHaveLength(0);
  a.leave();
  expect(a.invite()).toBe(true);
  expect(a.waiting).toBe(true);
  expect(a.frame()).toBeUndefined();
  expect(invitations).toBe(1);
  connected = true;
  pending = false;
  a.update(0, true);
  b.update(0, true);
  expect(a.mode).toBe("pair");
  expect(b.mode).toBe("pair");
  expect(b.strike()).toBe(false);
  expect(a.strike()).toBe(true);
  expect(sent).toHaveLength(1);
  inbox[1].push({ ...sent[0], side: 1 });
  b.update(0, true);
  expect(b.frame()!.stroke).toEqual(sent[0]);
  let hit = false;
  for (let i = 0; i < 170 && !hit; i++) {
    b.update(dt, true);
    const frame = b.frame()!;
    const target = b.stance(frame);
    if (target) steer(guest, target);
    if (frame.timing === "swing" && frame.window?.sweet) hit = b.strike();
  }
  expect(hit).toBe(true);
  expect(sent[1]?.side).toBe(1);
  a.update(0, true);
  expect(a.frame()!.stroke).toEqual(sent[1]);
  const { x, z } = host.player;
  const before = host.snapshot();
  a.leave();
  expect(host.snapshot()).toEqual(before);
  expect(host.player).toMatchObject({ x, z });
  b.update(0, true);
  expect(a.frame()).toBeUndefined();
  expect(b.frame()).toBeUndefined();
  expect(closes).toBeGreaterThanOrEqual(1);
});
