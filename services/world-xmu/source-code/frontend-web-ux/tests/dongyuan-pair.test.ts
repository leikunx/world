import { afterEach, expect, mock, test } from "bun:test";
import { createDongyuanPair } from "../src/pages/home/dongyuan-pair";
import type { RallyStroke } from "../src/pages/home/dongyuan-rally";

type Call = {
  url: string;
  init: RequestInit;
  body: { action: string; token: string } & Record<string, unknown>;
};

const globals = ["document", "window", "navigator", "fetch", "setTimeout"].map(
  (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
);
const court = { x: -381.87, z: -232.63 };
const waiting = { status: "waiting", cursor: 0, strokes: [] };
const paired = { status: "paired", id: "pair", side: -1, cursor: 1, strokes: [] };
const closed = { status: "closed" };
const serve = { point: 0, index: 0, side: -1, aim: "center", at: 0 } as const satisfies RallyStroke;
const reply = { point: 0, index: 1, side: 1, aim: "left", at: 580 } as const satisfies RallyStroke;
const cleanup: (() => void)[] = [];

function stub(key: string, value: unknown) {
  Object.defineProperty(globalThis, key, { configurable: true, value });
}

afterEach(() => {
  for (const leave of cleanup.splice(0)) leave();
  for (const [key, descriptor] of globals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

function fixture(handle: (call: Call) => unknown) {
  const calls: Call[] = [];
  const errors = mock();
  const wake = mock();
  const document = Object.assign(new EventTarget(), { hidden: false });
  const window = new EventTarget();
  const navigator = { onLine: true };
  stub("document", document);
  stub("window", window);
  stub("navigator", navigator);
  stub("fetch", async (url: string, init: RequestInit) => {
    const call: Call = { url, init, body: JSON.parse(String(init.body)) };
    calls.push(call);
    return Response.json(call.body.action === "leave" ? closed : await handle(call));
  });
  const adapter = createDongyuanPair({
    position: () => ({ ...court, inappropriate: "private data" }),
    wake,
    onError: errors,
  });
  cleanup.push(adapter.leave);
  return { adapter, calls, document, window, navigator, wake, errors };
}

async function until(condition: () => unknown) {
  const deadline = Date.now() + 2000;
  while (!condition() && Date.now() < deadline) await Bun.sleep(2);
  expect(condition()).toBeTruthy();
}

test("only an explicit invite sends data, then pairing relays opponent strokes and updates the cursor", async () => {
  const pairResponse = Promise.withResolvers<unknown>();
  const strokeAck = Promise.withResolvers<unknown>();
  const nextPoll = Promise.withResolvers<unknown>();
  let strokes = 0;
  const { adapter, calls, wake } = fixture(({ body }) => {
    if (body.action === "join") return waiting;
    if (body.action === "stroke")
      return ++strokes === 1 ? strokeAck.promise : { status: "accepted" };
    return body.since === 0 ? pairResponse.promise : nextPoll.promise;
  });
  expect(calls).toEqual([]);
  adapter.send(serve);
  adapter.leave();
  expect(calls).toEqual([]);
  adapter.invite();
  adapter.invite();
  const join = calls[0]!;
  expect(join.url).toBe("/api/tennis");
  expect(join.body).toEqual({
    action: "join",
    token: expect.any(String),
    consent: true,
    position: court,
  });
  expect(join.init).toMatchObject({ credentials: "omit", mode: "same-origin", method: "POST" });
  expect(adapter.pending()).toBe(true);
  expect(adapter.session()).toBeUndefined();
  await until(() => calls.some(({ body }) => body.action === "poll"));
  expect(adapter.session()).toBeUndefined();
  pairResponse.resolve({
    ...paired,
    cursor: 3,
    strokes: [{ seq: 3, stroke: { ...reply, nickname: "unused" } }],
  });
  await until(adapter.session);
  expect(adapter.session()).toEqual({ id: "pair", side: -1 });
  expect(adapter.pending()).toBe(false);
  expect(adapter.drain()).toEqual([reply]);
  expect(adapter.drain()).toEqual([]);
  expect(wake.mock.calls.length).toBeGreaterThanOrEqual(2);

  adapter.send(reply);
  adapter.send(serve);
  const swing = { ...serve, index: 2, at: 570 };
  adapter.send(swing);
  expect(strokes).toBe(1);
  strokeAck.resolve({ status: "accepted" });
  await until(() => strokes === 2);
  expect(
    calls.filter(({ body }) => body.action === "stroke").map(({ body }) => body.stroke),
  ).toEqual([serve, swing]);
  await until(() => calls.some(({ body }) => body.action === "poll" && body.since === 3));
  const poll = calls.find(({ body }) => body.action === "poll" && body.since === 3)!;
  adapter.leave();
  expect(poll.init.signal?.aborted).toBe(true);
  expect(adapter.session()).toBeUndefined();
  expect(calls.at(-1)?.body).toEqual({ action: "leave", token: join.body.token });
  expect(calls.at(-1)?.init.keepalive).toBe(true);
  nextPoll.resolve(closed);
});

test("cancel and hide close only the active invite and ignore a late response", async () => {
  const first = Promise.withResolvers<unknown>();
  const second = Promise.withResolvers<unknown>();
  let joins = 0;
  const { adapter, calls, document, errors } = fixture(
    () => (++joins === 1 ? first : second).promise,
  );
  adapter.invite();
  adapter.leave();
  expect(calls[0]?.init.signal?.aborted).toBe(true);
  adapter.invite();
  const nextJoin = calls[2]!;
  expect(nextJoin.body.token).not.toBe(calls[0]?.body.token);
  first.resolve(paired);
  await Bun.sleep(0);
  expect(adapter.session()).toBeUndefined();
  expect(adapter.pending()).toBe(true);
  document.hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  expect(adapter.pending()).toBe(false);
  expect(nextJoin.init.signal?.aborted).toBe(true);
  expect(calls[3]?.body).toEqual({ action: "leave", token: nextJoin.body.token });
  expect(errors).toHaveBeenCalledTimes(1);
  adapter.invite();
  second.resolve(paired);
  await Bun.sleep(0);
  expect(calls).toHaveLength(4);
  expect(adapter.session()).toBeUndefined();
});

test("retries at most once with an unchanged token and recovers the practice state", async () => {
  const { adapter, calls, errors, navigator } = fixture(() => {
    throw new TypeError("transport");
  });
  navigator.onLine = false;
  adapter.invite();
  expect(calls).toHaveLength(0);
  expect(adapter.error()).toContain("离线");
  navigator.onLine = true;
  adapter.invite();
  await until(() => adapter.error()?.includes("无法连接"));
  expect(calls).toHaveLength(3);
  expect(calls[0]?.body).toEqual(calls[1]?.body);
  expect(calls[2]?.body.action).toBe("leave");
  expect(adapter.pending()).toBe(false);
  expect(adapter.session()).toBeUndefined();
  expect(errors).toHaveBeenCalledTimes(2);
});

test("a waiting invitation expires and cancels its in-flight request", async () => {
  const active = Promise.withResolvers<unknown>();
  const { adapter, calls } = fixture(() => active.promise);
  const actualTimeout = setTimeout;
  stub("setTimeout", (handler: () => void, ms: number) =>
    actualTimeout(handler, ms === 60000 ? 2 : ms),
  );
  adapter.invite();
  await until(() => adapter.error()?.includes("暂时没有球友"));
  expect(adapter.pending()).toBe(false);
  expect(calls[0]?.init.signal?.aborted).toBe(true);
  expect(calls[1]?.body.action).toBe("leave");
  active.resolve(closed);
});
