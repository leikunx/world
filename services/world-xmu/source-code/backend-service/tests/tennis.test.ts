import { expect, spyOn, test } from "bun:test";
import { createApp } from "../app";

const localOrigin = "http://localhost:3000";
const publicOrigin = "https://world-xmu.leikunx.com";
const courtCenter = { x: -389.478, z: -231.204 };
const courtAisle = { x: -379.842, z: -232.988 };

function relay() {
  // Tennis should work without touching the save store.
  const app = createApp({} as Parameters<typeof createApp>[0]);
  return (data: unknown, overrides: RequestInit = {}, target = localOrigin) =>
    app(
      new Request(target + "/api/tennis", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: localOrigin,
          "sec-fetch-site": "same-origin",
        },
        body: JSON.stringify(data),
        ...overrides,
      }),
    );
}

const invite = (token: string, position = courtCenter) => ({
  action: "join",
  token,
  consent: true,
  position,
});
const poll = (token: string, since = 0) => ({ action: "poll", token, since });
const leave = (token: string) => ({ action: "leave", token });
const openStroke = { point: 0, index: 0, side: -1, aim: "center", at: 0 };
const sendStroke = (token: string, id: string, stroke = openStroke) => ({
  action: "stroke",
  token,
  id,
  stroke,
});
const waiting = { status: "waiting", cursor: 0, strokes: [] };
const closed = { status: "closed", cursor: 0, strokes: [] };

test("tennis only accepts explicit consent in the court area from the same origin", async () => {
  const send = relay();
  const token = crypto.randomUUID();
  const join = invite(token);
  const method = await send(undefined, { method: "GET" });
  expect(method.status).toBe(405);
  expect(method.headers.get("allow")).toBe("POST");
  const wrongHeaders: HeadersInit[] = [
    { "content-type": "application/json" },
    { "content-type": "application/json", origin: "https://other.example" },
    { "content-type": "application/json", origin: "http://localhost:3001" },
    { "content-type": "application/json", origin: localOrigin, "sec-fetch-site": "same-site" },
  ];
  for (const headers of wrongHeaders) expect((await send(join, { headers })).status).toBe(403);
  expect(
    (await send(join, { headers: { origin: localOrigin, "content-type": "text/plain" } })).status,
  ).toBe(415);
  expect((await send(join, { body: " ".repeat(1024) + JSON.stringify(join) })).status).toBe(413);
  expect((await send(join, { body: "{" })).status).toBe(400);
  for (const bad of [
    { ...join, consent: false },
    { ...join, consent: "true" },
    { ...join, token: "short" },
    { ...join, token: "00000000-0000-1000-8000-000000000000" },
    { ...join, name: "unused" },
    invite(token, { x: -357.73, z: -285.65 }),
    invite(token, { x: -379.547, z: -233.042 }),
    { ...join, position: { ...courtCenter, y: 11.6 } },
    { ...join, position: { ...courtCenter, x: String(courtCenter.x) } },
    { ...join, position: { ...courtCenter, x: NaN } },
  ])
    expect((await send(bad)).status).toBe(400);

  const publicHeaders = { "content-type": "application/json; charset=UTF-8", origin: publicOrigin };
  const admitted = await send(
    invite(token, courtAisle),
    { headers: publicHeaders },
    "http://world-xmu.leikunx.com",
  );
  expect(admitted.headers.get("cache-control")).toBe("no-store");
  expect(admitted.headers.get("set-cookie")).toBeNull();
  expect(await admitted.json()).toEqual(waiting);
});

test("tennis pairs consenting visitors and wakes a waiting player once", async () => {
  const send = relay();
  const first = crypto.randomUUID();
  const second = crypto.randomUUID();
  const third = crypto.randomUUID();
  expect(await (await send(invite(first))).json()).toEqual(waiting);
  expect(await (await send(invite(first))).json()).toEqual(waiting);

  const matching = send(poll(first));
  await Bun.sleep(0);
  expect((await send(poll(first))).status).toBe(409);
  const joined = await (await send(invite(second))).json();
  expect(joined).toEqual({
    status: "paired",
    id: expect.any(String),
    side: 1,
    cursor: 1,
    strokes: [],
  });
  const pairedFirst = { ...joined, side: -1 };
  expect(await (await matching).json()).toEqual(pairedFirst);
  expect(await (await send(invite(first))).json()).toEqual(pairedFirst);
  expect(await (await send(poll(third))).json()).toEqual(closed);
  expect(await (await send(invite(third))).json()).toEqual(waiting);
  expect((await send(sendStroke(third, joined.id))).status).toBe(409);
  expect((await send(poll(second, 2))).status).toBe(409);
  expect((await send({ ...poll(second), since: "1" })).status).toBe(400);
});

test("tennis relays only new opponent strokes and accepts bounded exact retries", async () => {
  const send = relay();
  const first = crypto.randomUUID();
  const second = crypto.randomUUID();
  await send(invite(first));
  const { id } = await (await send(invite(second))).json();
  const accepted = { status: "accepted" };
  expect((await send(sendStroke(first, crypto.randomUUID()))).status).toBe(409);
  expect((await send(sendStroke(second, id))).status).toBe(409);
  expect((await send(sendStroke(second, id, { ...openStroke, side: 1 }))).status).toBe(409);

  const receiving = send(poll(second, 1));
  expect(await (await send(sendStroke(first, id))).json()).toEqual(accepted);
  expect(await (await send(sendStroke(first, id))).json()).toEqual(accepted);
  expect((await send(sendStroke(first, id, { ...openStroke, aim: "right" }))).status).toBe(409);
  expect(await (await receiving).json()).toEqual({
    status: "paired",
    id,
    side: 1,
    cursor: 2,
    strokes: [{ seq: 2, stroke: openStroke }],
  });
  expect(await (await send(poll(first, 1))).json()).toEqual({
    status: "paired",
    id,
    side: -1,
    cursor: 2,
    strokes: [],
  });

  const reply = { ...openStroke, index: 1, side: 1, aim: "left", at: 850 };
  expect((await send(sendStroke(second, id, { ...reply, index: 2 }))).status).toBe(409);
  expect((await send(sendStroke(first, id, { ...reply, side: -1 }))).status).toBe(409);
  for (const stroke of [
    { ...reply, aim: "wide" },
    { ...reply, at: 0 },
    { ...reply, at: 4001 },
    { ...reply, at: 850.5 },
    { ...reply, player: second },
  ])
    expect((await send(sendStroke(second, id, stroke))).status).toBe(400);
  expect(await (await send(sendStroke(second, id, reply))).json()).toEqual(accepted);

  const nextServe = { ...openStroke, point: 1, side: 1 };
  expect((await send(sendStroke(first, id, { ...nextServe, side: -1 }))).status).toBe(409);
  expect((await send(sendStroke(second, id, { ...nextServe, point: 2 }))).status).toBe(409);
  expect((await send(sendStroke(second, id, { ...nextServe, at: 1 }))).status).toBe(400);
  expect(await (await send(sendStroke(second, id, nextServe))).json()).toEqual(accepted);
  expect(await (await send(sendStroke(first, id))).json()).toEqual(accepted);
  expect(await (await send(poll(first, 2))).json()).toEqual({
    status: "paired",
    id,
    side: -1,
    cursor: 4,
    strokes: [
      { seq: 3, stroke: reply },
      { seq: 4, stroke: nextServe },
    ],
  });
  expect(await (await send(poll(second, 2))).json()).toEqual({
    status: "paired",
    id,
    side: 1,
    cursor: 4,
    strokes: [],
  });
});

test("tennis leave is repeatable and closes both sides, even when it precedes join", async () => {
  const send = relay();
  const first = crypto.randomUUID();
  const second = crypto.randomUUID();
  const canceled = crypto.randomUUID();
  const left = { status: "closed" };
  expect(await (await send(leave(canceled))).json()).toEqual(left);
  expect(await (await send(invite(canceled))).json()).toEqual(closed);
  expect(await (await send(invite(first))).json()).toEqual(waiting);
  const { id } = await (await send(invite(second))).json();
  const pending = send(poll(second, 1));
  expect(await (await send(leave(first))).json()).toEqual(left);
  expect(await (await pending).json()).toEqual(closed);
  expect(await (await send(leave(first))).json()).toEqual(left);
  expect(await (await send(invite(second))).json()).toEqual(closed);
  expect((await send(sendStroke(first, id))).status).toBe(409);
  expect(await (await send(invite(crypto.randomUUID()))).json()).toEqual(waiting);
});

test("tennis cancels an aborted poll and expires a disconnected peer and absolute sessions", async () => {
  let now = Date.now();
  const control = spyOn(Date, "now").mockImplementation(() => now);
  try {
    const send = relay();
    const first = crypto.randomUUID();
    const second = crypto.randomUUID();
    await send(invite(first));
    await send(invite(second));
    const controller = new AbortController();
    const inFlight = send(poll(first, 1), { signal: controller.signal });
    await Bun.sleep(0);
    controller.abort();
    expect((await inFlight).status).toBe(200);
    now += 10_000;
    expect((await send(poll(first))).status).toBe(200);
    now += 10_001;
    expect(await (await send(poll(first))).json()).toEqual(closed);
    expect(await (await send(poll(second))).json()).toEqual(closed);

    const visitor = crypto.randomUUID();
    await send(invite(visitor));
    for (let i = 0; i < 12; i++) {
      now += 10_000;
      const tick = new AbortController();
      const pending = send(poll(visitor), { signal: tick.signal });
      await Bun.sleep(0);
      tick.abort();
      expect(await (await pending).json()).toEqual(i < 11 ? waiting : closed);
    }

    const newFirst = crypto.randomUUID();
    const newSecond = crypto.randomUUID();
    await send(invite(newFirst));
    await send(invite(newSecond));
    for (let i = 0; i < 120; i++) {
      now += 15_000;
      for (const token of [newFirst, newSecond]) {
        const state = await (await send(poll(token))).json();
        expect(state.status).toBe(i < 119 ? "paired" : "closed");
      }
    }
  } finally {
    control.mockRestore();
  }
});

test("tennis bounds active players and stroke history without skipping unseen strokes", async () => {
  const send = relay();
  const first = crypto.randomUUID();
  const second = crypto.randomUUID();
  const spare = crypto.randomUUID();
  await send(invite(first));
  const { id } = await (await send(invite(second))).json();
  for (let i = 2; i < 128; i++) expect((await send(invite(crypto.randomUUID()))).status).toBe(200);
  expect((await send(invite(spare))).status).toBe(503);

  for (let index = 0; index < 130; index++) {
    const side = index % 2 === 0 ? -1 : 1;
    const stroke = { ...openStroke, index, side, at: index === 0 ? 0 : 850 };
    expect((await send(sendStroke(side === -1 ? first : second, id, stroke))).status).toBe(200);
  }
  expect((await send(poll(first, 2))).status).toBe(409);
  const caughtUp = await (await send(poll(first, 3))).json();
  expect(caughtUp.cursor).toBe(131);
  expect(caughtUp.strokes.map((entry: { seq: number }) => entry.seq)).toEqual(
    Array.from({ length: 64 }, (_, index) => 5 + index * 2),
  );
  await send(leave(first));
  expect(await (await send(invite(spare))).json()).toEqual(waiting);
});
