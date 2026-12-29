import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Guest } from "@libraries/xmu-multiplayer/presence";
import type { Down, Motion, Up } from "@libraries/xmu-multiplayer/protocol";
import { startCampus } from "../social-server";

const driver: Motion = {
  x: 0,
  z: 0,
  y: 2,
  mode: "car",
  yaw: 0,
  speed: 0,
  skin: 0,
  avatar: "lanyu",
  electric: false,
  edition: 1,
};

function recipient(index: number, accept = true) {
  const id = index.toString(16).padStart(10, "0").toUpperCase();
  const messages: Down[] = [];
  const closed: number[] = [];
  const guest = new Guest(
    { id, name: "同学" + index },
    (wire) => {
      if (!accept) return false;
      messages.push(JSON.parse(wire));
      return true;
    },
    (code) => closed.push(code),
  );
  return { id, guest, closed, messages };
}

// Use the real Siming room configuration. Only the test clock and the final
// receiver are controlled. No browser profile, saved game or wall-clock sleeps.
function setup() {
  const directory = mkdtempSync(join(tmpdir(), "siming-delivery-"));
  const { campus, stop } = startCampus({ directory, port: 0 });
  let now = 1800000000000;
  const send = (guest: Guest, action: Up) => campus.message(guest, JSON.stringify(action), now);
  const tick = () => {
    campus.tick((now += 2300));
    campus.tick((now += 2300));
  };
  return {
    join: (guest: Guest, foreground = false) => campus.arrive(guest, now, foreground),
    leave: (guest: Guest) => campus.leave(guest),
    send,
    tick,
    async close() {
      await stop();
      rmSync(directory, { recursive: true });
    },
  };
}

test("a seat survives a failed hello, a foreground change and a stationary edition change", async () => {
  const room = setup();
  try {
    const a = recipient(1);
    const b = recipient(1);
    const blocked = recipient(1, false);
    const observer = recipient(2);
    const active = room.join(a.guest)!;
    const viewer = room.join(observer.guest)!;
    room.send(active, { type: "move", pose: driver });
    room.send(viewer, {
      type: "move",
      pose: { ...driver, edition: undefined, mode: "foot", x: 2 },
    });
    room.tick();
    const frames = () => observer.messages.filter((m) => m.type === "peers");
    expect(
      frames()
        .at(-1)
        ?.actors.map((p) => p.edition),
    ).toEqual([1]);

    // The initial hello must be accepted before switching output or closing A.
    expect(room.join(blocked.guest, true)).toBeUndefined();
    expect(blocked.closed).toEqual([4013]);
    expect(a.closed).toEqual([]);
    const seat = room.join(b.guest, true)!;
    expect(a.closed).toEqual([4002]);
    expect(b.messages[0]).toMatchObject({ type: "hello", count: 2, me: { id: a.id } });
    const oldFrames = a.messages.length;
    room.tick();
    expect(
      frames()
        .at(-1)
        ?.actors.map((p) => p.edition),
    ).toEqual([1]);
    const before = frames().length;
    room.send(seat, { type: "move", pose: { ...driver, edition: 24 } });
    room.tick();
    expect(frames()).toHaveLength(before + 1);
    expect(
      frames()
        .at(-1)
        ?.actors.map((p) => [p.id, p.edition]),
    ).toEqual([[a.id, 24]]);
    expect(frames().every((m) => m.actors.length === 1 && m.actors[0]?.id === a.id)).toBe(true);
    expect(observer.messages.filter((m) => m.type === "total").map((m) => m.count)).toEqual([2]);
    room.send(seat, { type: "choose", list: { pins: [], hidden: [] }, chat: "open", world: true });
    room.send(viewer, {
      type: "choose",
      list: { pins: [], hidden: [] },
      chat: "ready",
      world: true,
    });
    room.tick();
    expect(b.messages.filter((m) => m.type === "audience").at(-1)).toMatchObject({
      world: true,
      ids: [observer.id],
    });
    expect(a.messages).toHaveLength(oldFrames);
  } finally {
    await room.close();
  }
});

test("the actual readers follow the advertised IDs at 99, 100, 101 and back", async () => {
  const room = setup();
  const players: ReturnType<typeof recipient>[] = [];
  function join() {
    const index = players.length;
    const player = recipient(index + 1);
    players.push(player);
    const guest = room.join(player.guest)!;
    room.send(guest, {
      type: "choose",
      chat: index === 0 ? "open" : "ready",
      direct: true,
      world: true,
      list: { pins: [], hidden: [] },
    });
    // An isolated writer and ten neighbors. Others can only receive world messages.
    const x = index <= 10 ? 0 : 1200;
    room.send(guest, { type: "move", pose: { ...driver, x, mode: "foot", edition: undefined } });
  }
  try {
    let round = 0;
    for (const size of [99, 100, 101, 100, 99]) {
      while (players.length < size) join();
      while (players.length > size) room.leave(players.pop()!.guest);
      room.tick();
      const writer = players[0]!;
      const scope = writer.messages.filter((m) => m.type === "audience").at(-1)!;
      const world = size < 100;
      const expected = players.slice(1, world ? size : 11).map((p) => p.id);
      expect(!!scope.world).toBe(world);
      expect([...scope.ids].sort()).toEqual(expected);
      expect([...(scope.direct ?? [])].sort()).toEqual(players.slice(1, 11).map((p) => p.id));
      const text = "边界" + ++round;
      room.send(writer.guest, { type: "chat", text, to: scope.ids, world: scope.world });
      const received = players.flatMap(({ id, messages }) =>
        messages.flatMap((m) =>
          m.type === "chat" && m.text === text && m.sent === undefined ? [id] : [],
        ),
      );
      // An exact list comparison catches duplicates and stale or missing recipients.
      expect(received).toEqual(expected);
      const receipts = writer.messages.filter((m) => m.type === "chat" && m.text === text);
      expect(receipts).toHaveLength(1);
      expect(receipts[0]).toMatchObject({ sent: expected.length });
    }
  } finally {
    await room.close();
  }
});
