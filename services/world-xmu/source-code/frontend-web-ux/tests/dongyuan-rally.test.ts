import { expect, test } from "bun:test";
import { dongyuanCourt as court, dongyuanLocal } from "../src/pages/home/dongyuan-court";
import {
  createRally,
  rallyApply,
  rallyBallRadius,
  rallyFrame,
  rallyStep,
  rallyStrike,
  type RallyAim,
  type RallySide,
  type RallyState,
} from "../src/pages/home/dongyuan-rally";

const aims = ["left", "center", "right"] as const;
const sides = [-1, 1] as const;

function serve(side: RallySide = -1, aim: RallyAim = "center") {
  return rallyStrike(createRally("pair", side), side, aim, court);
}

function clock(state: RallyState, offset = 0) {
  return rallyStep(state, state.flight!.receive!.ideal / 1000 + offset, court);
}

function settle(state: RallyState) {
  return rallyStep(state, 8, court);
}

function impact(state: RallyState) {
  return rallyFrame(rallyStep(state, state.flight!.end.at - state.age, court), court);
}

test("serves from both court anchors, clears the mesh, and bounces on the real court", () => {
  for (const side of sides) {
    for (const [i, aim] of aims.entries()) {
      const ready = rallyFrame(createRally("pair", side), court);
      const { state, stroke } = serve(side, aim);
      const flight = state.flight!;
      const bounce = flight.bounce!;
      const anchor = dongyuanLocal(court.players[side === -1 ? 0 : 1]);
      expect(ready.serving?.v).toBeCloseTo(anchor.v, 9);
      expect(ready.serving?.u).toBeCloseTo(anchor.u, 9);
      expect(stroke).toEqual({ point: 0, index: 0, side, aim, at: 0 });
      expect(rallyFrame(state, court).ball).toEqual(ready.ball);
      expect(flight.hitter.contact).toEqual(ready.ball);
      expect(bounce.ball.u).toBeCloseTo((side * (i - 1) * court.halfWidth) / 2, 4);
      expect(bounce.ball.v * side).toBeLessThan(-4);
      const netTime = -flight.leg.origin.v / flight.leg.velocity.v;
      const net = rallyFrame(rallyStep(state, netTime, court), court).ball;
      expect(net.v).toBeCloseTo(0, 8);
      expect(net.y - rallyBallRadius).toBeGreaterThan(court.netTop);
      const onFloor = rallyFrame(rallyStep(state, bounce.at, court), court).ball;
      expect(onFloor.y - rallyBallRadius).toBeCloseTo(court.floor(onFloor.u, onFloor.v), 8);
      const rebounding = rallyFrame(rallyStep(state, bounce.at + 0.14, court), court).ball;
      expect(rebounding.y - court.floor(rebounding.u, rebounding.v)).toBeGreaterThan(0.5);
      const receive = rallyFrame(clock(state), court);
      expect(receive.timing).toBe("swing");
      expect(receive.window?.sweet).toBe(true);
      expect(receive.receiver?.side).toBe(side === 1 ? -1 : 1);
      expect(receive.receiver?.contact).toEqual(receive.ball);
    }
  }
});

test("early and late swings generate physical net and out contacts", () => {
  for (const side of sides) {
    const { state } = serve(side);
    const receiver = side === -1 ? 1 : -1;
    expect(rallyStrike(state, receiver, "center", court).stroke).toBeUndefined();
    const low = rallyStrike(clock(state, -0.13), receiver, "left", court).state;
    const high = rallyStrike(clock(state, 0.135), receiver, "right", court).state;
    expect(low.stroke?.index).toBe(1);
    expect(high.stroke?.index).toBe(1);
    const lowEnd = impact(low);
    expect(lowEnd.lastPoint).toEqual({ point: 0, winner: side, reason: "net", hits: 2 });
    expect(Math.abs(lowEnd.ball.v)).toBeLessThanOrEqual(rallyBallRadius + 0.029 + 1e-8);
    expect(lowEnd.ball.y - rallyBallRadius).toBeLessThanOrEqual(court.netTop);
    const out = impact(high);
    expect(out.lastPoint).toEqual({ point: 0, winner: side, reason: "out", hits: 2 });
    expect(Math.abs(out.ball.v)).toBeGreaterThan(court.halfLength + 1);
    expect(out.ball.y - rallyBallRadius).toBeCloseTo(court.floor(out.ball.u, out.ball.v), 8);
  }
});

test("a taller net stops the same serve even through a long frame", () => {
  const tall = { ...court, netTop: court.netTop + 4 };
  const { state } = rallyStrike(createRally("pair"), -1, "center", tall);
  expect(state.flight?.bounce).toBeUndefined();
  const stopped = rallyFrame(rallyStep(state, state.flight!.end.at + 0.2, tall), tall);
  expect(stopped.lastPoint?.reason).toBe("net");
  expect(stopped.ball.v).toBeCloseTo(-0.029 - rallyBallRadius, 5);
  expect(stopped.receiver).toBeUndefined();
});

test("a graded court uses the height below the ball at both landings", () => {
  const graded = { ...court, floor: (u: number, v: number) => court.floor(u, v) + 0.04 * v };
  const { state } = rallyStrike(createRally("pair"), -1, "right", graded);
  const { bounce, end } = state.flight!;
  expect(bounce?.ball.y).toBeCloseTo(
    graded.floor(bounce!.ball.u, bounce!.ball.v) + rallyBallRadius,
    8,
  );
  expect(end.ball.y).toBeCloseTo(graded.floor(end.ball.u, end.ball.v) + rallyBallRadius, 8);
  const before = rallyStep(state, end.at - 0.005, graded);
  expect(before.phase).toBe("flight");
  expect(rallyStep(before, 0.01, graded).lastPoint?.reason).toBe("miss");
});

test("practice returns playable shots from either half and settles a miss once", () => {
  for (const side of sides) {
    let state = rallyStrike(createRally("practice", side), side, "right", court).state;
    for (const aim of [...aims, "left", "center"] as const) {
      state = clock(state);
      expect(state.stroke?.side).toBe(side === 1 ? -1 : 1);
      state = clock(state);
      const { state: next, stroke } = rallyStrike(state, side, aim, court);
      expect(stroke?.side).toBe(side);
      state = next;
    }
    expect(state.hits).toBe(11);
    expect(state.best).toBe(11);
    state = settle(state);
    expect(state.lastPoint).toMatchObject({ reason: "miss", winner: -side, hits: 12 });
    expect(settle(state).score).toEqual(side === -1 ? { [-1]: 0, [1]: 1 } : { [-1]: 1, [1]: 0 });
    const frame = rallyFrame(state, court);
    expect(frame.serving?.side).toBe(side);
    expect(frame.hitter).toEqual(frame.serving);
    expect(frame.serving).toBeDefined();
    expect(frame.ball).toEqual(frame.serving!.contact);
    const next = rallyStrike(state, side, "center", court).state;
    expect(next.point).toBe(1);
    expect(next.best).toBe(12);
    expect(next.hits).toBe(1);
  }
});

test("paired clients replay discrete swings and recover from a delayed return", () => {
  const { state: sending, stroke: first } = serve(-1, "right");
  const receiving = rallyApply(createRally("pair"), first, court);
  const { state: returned, stroke: second } = rallyStrike(clock(receiving), 1, "left", court);
  expect(second?.at).toBe(receiving.flight!.receive!.ideal);
  const prematureMiss = settle(sending);
  expect(prematureMiss.lastPoint?.reason).toBe("miss");
  expect(prematureMiss.score[-1]).toBe(1);
  const replay = rallyApply(prematureMiss, second, court);
  expect(replay).toEqual(returned);
  expect(rallyApply(replay, first, court)).toBe(replay);
  expect(rallyApply(replay, second, court)).toBe(replay);
  expect(rallyApply(replay, { ...second, index: 8 }, court)).toBe(replay);
  expect(rallyApply(replay, { ...second, index: 2, at: 4, side: -1 }, court)).toBe(replay);
  expect(rallyApply(replay, { ...second, index: 2, at: NaN, side: -1 }, court)).toBe(replay);
  expect(rallyApply(replay, { ...second, index: 2, aim: "back", side: -1 }, court)).toBe(replay);
  const point = settle(replay);
  const { state: next, stroke: nextServe } = rallyStrike(point, 1, "center", court);
  expect(nextServe).toEqual({ point: 1, index: 0, side: 1, at: 0, aim: "center" });
  expect(next.score[1]).toBe(1);
  expect(next.lastPoint).toBeUndefined();
  expect(rallyApply(replay, nextServe, court)).toBe(replay);
  expect(rallyApply(point, nextServe, court)).toEqual(next);
  const almostSettled = rallyStep(replay, replay.flight!.end.at - 0.1, court);
  expect(almostSettled.phase).toBe("flight");
  expect(rallyApply(almostSettled, nextServe, court)).toEqual(next);
  expect(rallyApply(next, second, court)).toBe(next);
});

test("frame steps do not affect the event-selected trajectory or point", () => {
  const make = () => serve().state;
  const now = make().flight!.receive!.ideal / 1000;
  const once = rallyStep(make(), now, court);
  let partial = make();
  for (let i = 0; i < 12; i++) partial = rallyStep(partial, now / 12, court);
  const a = rallyStrike(once, 1, "right", court);
  const b = rallyStrike(partial, 1, "right", court);
  expect(a.stroke).toEqual(b.stroke);
  expect(a.state.flight).toEqual(b.state.flight);
  expect(settle(a.state).lastPoint).toEqual(settle(b.state).lastPoint);
});
