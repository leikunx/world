import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Guest } from "../src/social-presence";
import { startHub, type CampusId } from "../src/social-hub";
import type { Down, Motion, Person, Up } from "../src/social-protocol";

const campuses: CampusId[] = ["siming", "xiangan", "zhangzhou", "malaysia"];
const domain = (id: CampusId) => "world-xmu" + (id === "siming" ? "" : "-" + id) + ".leikunx.com";
const pose: Motion = {
  x: 3,
  z: 5,
  y: 1,
  yaw: 0,
  speed: 0,
  mode: "foot",
  avatar: "lanyu",
  skin: 3,
  electric: false,
};

function server() {
  const directory = mkdtempSync(join(tmpdir(), "xmu-multiplayer-"));
  const hub = startHub({
    port: 0,
    directory,
    production: true,
    sample: () => ({ total: performance.now(), busy: 0 }),
  });
  const endpoint = hub.server.url.origin + "/api/campus/";
  const sockets: WebSocket[] = [];
  function request(id: CampusId, path = "session", cookie = "") {
    const host = domain(id);
    return fetch(endpoint + path, {
      method: path === "session" ? "POST" : "GET",
      headers: { host, origin: "https://" + host, cookie },
    });
  }
  async function player(id: CampusId, resume?: string) {
    const host = domain(id);
    const session = await request(id, "session", resume);
    expect(session.status).toBe(200);
    const profile: Person = await session.json();
    const cookie = resume ?? session.headers.get("set-cookie")!.split(";")[0]!;
    const frames: Down[] = [];
    const socket = new WebSocket(endpoint.replace(/^http/, "ws") + "live", {
      headers: { host, origin: "https://" + host, cookie },
    });
    sockets.push(socket);
    const wait = async <T extends Down["type"]>(
      kind: T,
      test: (msg: Extract<Down, { type: T }>) => boolean = () => true,
    ) => {
      const deadline = performance.now() + 4000;
      do {
        const msg = frames.find((m) => m.type === kind && test(m as Extract<Down, { type: T }>));
        if (msg) return msg as Extract<Down, { type: T }>;
        if (socket.readyState === 3) throw Error(id + ": closed before " + kind);
        await Bun.sleep(20);
      } while (performance.now() < deadline);
      throw Error(id + ": no " + kind + " in " + frames.map((f) => f.type).join());
    };
    socket.onmessage = ({ data }) => frames.push(JSON.parse(data));
    function send(m: Up) {
      socket.send(JSON.stringify(m));
    }
    const hello = await wait("hello");
    expect(hello.me).toEqual(profile);
    send({ type: "choose", list: { pins: [], hidden: [] }, chat: "open", pause: true });
    send({ type: "move", pose });
    return { profile, frames, socket, wait, send, cookie };
  }
  async function close() {
    for (const ws of sockets) ws.close();
    await hub.stop();
    rmSync(directory, { recursive: true, force: true });
  }
  return { hub, request, directory, player, endpoint, close };
}

test("a new Siming login uses the same seat, retries and other campuses cannot take it", async () => {
  const t = server();
  try {
    const closed = (socket: WebSocket) =>
      new Promise<number>((resolve) =>
        socket.addEventListener("close", (e) => resolve(e.code), { once: true }),
      );
    for (const campus of campuses) {
      const original = await t.player(campus);
      const host = domain(campus);
      const cookie = original.cookie;
      const session = await t.request(campus, "session", cookie);
      expect(session.headers.has("X-Campus-Playing")).toBe(false);
      expect(await session.json()).toEqual(original.profile);
      const duplicate = new WebSocket(
        t.endpoint.replace(/^http/, "ws") + (campus === "siming" ? "live?retry=1" : "live"),
        {
          headers: { host, origin: "https://" + host, cookie },
        },
      );
      expect(await closed(duplicate)).toBe(4002);
      expect(original.socket.readyState).toBe(WebSocket.OPEN);
      if (campus !== "siming") continue;
      const viewer = await t.player("siming");
      const id = original.profile.id;
      await viewer.wait("peers", (m) => m.actors.some((p) => p.id === id));
      const room = t.hub.campus;
      const before = room.active.get(id)!;
      // A failed upgrade must leave the previous owner in control.
      const blocked: number[] = [];
      const failed = new Guest(
        before.me,
        () => false,
        (code) => blocked.push(code),
      );
      expect(room.arrive(failed, Date.now(), true)).toBeUndefined();
      expect(blocked).toEqual([4013]);
      expect(original.socket.readyState).toBe(WebSocket.OPEN);
      expect(room.active.get(id)).toBe(before);
      before.lastChat = Date.now();
      const oldClose = closed(original.socket);
      const next = await t.player("siming", cookie);
      expect(await oldClose).toBe(4002);
      expect((await next.wait("hello")).count).toBe(2);
      expect(next.profile).toEqual(original.profile);
      expect(room.active.get(id)).toBe(before);
      expect(room.active.size).toBe(2);
      expect(before.pose).toEqual(pose);
      expect(before.lastChat).toBeFinite();
      // Confirm only this return on this admitted connection. Do not echo
      // invalid view numbers or notify the spectator about a focus change.
      const held = await fetch(t.endpoint + "session", {
        method: "POST",
        headers: { host, origin: "https://" + host, cookie, Prefer: "return=minimal" },
      });
      expect(held.status).toBe(204);
      const priorView = held.headers.get("X-Campus-View");
      expect(priorView).toBe(String(before.foreground));
      next.send({ type: "foreground", view: 0 });
      next.send({ type: "foreground", view: 2.5 });
      next.send({ type: "foreground", view: 3 });
      expect(await next.wait("foreground")).toEqual({ type: "foreground", view: 3 });
      expect(viewer.frames.some((m) => m.type === "foreground")).toBe(false);
      expect(before.foreground).toBe(Number(priorView) + 1);
      // The earlier request reaches the socket upgrade *after* the foreground
      // check. It must not replace the freshly confirmed connection.
      const delayed = new WebSocket(t.endpoint.replace(/^http/, "ws") + "live?view=" + priorView, {
        headers: { host, origin: "https://" + host, cookie },
      });
      expect(await closed(delayed)).toBe(4002);
      expect(next.socket.readyState).toBe(WebSocket.OPEN);
      expect(room.active.size).toBe(2);
      expect(room.active.get(id)).toBe(before);
      await next.wait("peers", (m) => m.actors.some((p) => p.id === viewer.profile.id));
      next.send({ type: "move", pose: { ...pose, x: pose.x + 1 } });
      await viewer.wait("steps", (m) => m.updates.some(([, x]) => x === pose.x + 1));
      expect(viewer.frames.filter((m) => m.type === "peers" && m.actors.length !== 1)).toEqual([]);
      expect(room.active.get(id)).toBe(before);
      expect(room.active.size).toBe(2);
    }
  } finally {
    await t.close();
  }
});

test("Siming world chat reaches 98 readers without expanding actors or private chat and switches at 100", async () => {
  const t = server();
  try {
    const join = () => t.player("siming");
    const guests = await Promise.all(Array.from({ length: 99 }, join));
    const a = guests[0]!,
      far = guests[98]!;
    const outsider = await t.player("xiangan");
    const open = {
      type: "choose",
      list: { pins: [], hidden: [] },
      chat: "open",
      direct: true,
      world: true,
    } as const;
    const choose = { ...open, list: { pins: [], hidden: [] } };
    a.send(choose);
    far.send({ ...choose, chat: "ready" });
    far.send({ type: "move", pose: { ...pose, x: 1200 } });
    outsider.send(choose);
    const distinct = await a.wait("audience", (m) => m.world === true && m.ids.length === 98);
    expect(new Set(distinct.ids)).toEqual(new Set(guests.slice(1).map((g) => g.profile.id)));
    expect(distinct.direct).not.toContain(far.profile.id);
    const message: Up = { type: "chat", to: distinct.ids, text: "🌊".repeat(120), world: true };
    expect(new TextEncoder().encode(JSON.stringify(message)).length).toBeLessThanOrEqual(2048);
    a.send(message);
    const sent = await a.wait("chat", (m) => m.world === true && m.sent === 98);
    const received = await Promise.all(
      guests.slice(1).map((p) => p.wait("chat", (m) => m.id === sent.id)),
    );
    expect(received.every((m) => m.world && !m.direct && m.text === message.text)).toBe(true);
    for (const guest of guests) {
      expect(guest.frames.filter((m) => m.type === "chat")).toHaveLength(1);
      for (const m of guest.frames)
        if (m.type === "peers") expect(m.actors.length).toBeLessThanOrEqual(10);
    }
    expect(
      outsider.frames.some((m) => m.type === "chat" || (m.type === "audience" && m.world)),
    ).toBe(false);
    // A participant without the new composer still uses nearby-only recipients.
    const legacy = guests[1]!;
    expect(legacy.frames.some((m) => m.type === "audience" && (m.world || m.ids.length > 10))).toBe(
      false,
    );
    far.send({ ...choose, chat: "ready", list: { pins: [], hidden: [a.profile.id] } });
    await a.wait(
      "audience",
      (m) => !!m.world && m.ids.length === 97 && !m.ids.includes(far.profile.id),
    );
    a.frames.length = 0;
    far.send({ ...choose, chat: "ready" });
    await a.wait("audience", (m) => !!m.world && m.ids.length === 98);
    a.frames.length = 0;
    const hundred = await join();
    const nearby = await a.wait("audience", (m) => !m.world && m.ids.length <= 10);
    expect(nearby.ids).not.toContain(far.profile.id);
    await Bun.sleep(1210);
    a.send(message);
    await a.wait("chatError", (m) => m.text.includes("范围"));
    const extra = await join();
    await a.wait("total", (m) => m.count === 101);
    expect(a.frames.some((m) => m.type === "audience" && m.world)).toBe(false);
    a.frames.length = 0;
    hundred.socket.close();
    extra.socket.close();
    await a.wait("audience", (m) => !!m.world && m.ids.length === 98);
    a.send({ type: "whisper", to: far.profile.id, text: "私聊依然仅限互见" });
    await a.wait("chatError", (m) => m.text.includes("私聊"));
    expect(far.frames.filter((m) => m.type === "chat")).toHaveLength(1);
  } finally {
    await t.close();
  }
}, 20000);

test("four virtual hosts share one process and keep identities, cookies and saves separate", async () => {
  const t = server();
  try {
    for (const id of campuses) {
      const health = await t.request(id, "health");
      expect(await health.json()).toMatchObject({
        campus: id,
        status: "ok",
        service: "world-xmu-social",
      });
      const a = await t.request(id);
      expect(a.status).toBe(200);
      expect(a.headers.get("cache-control")).toBe("no-store");
      const header = a.headers.get("set-cookie")!;
      expect(header).toContain(id + "_traveler=");
      expect(header).toContain("HttpOnly; SameSite=Strict; Secure");
      expect(header).not.toContain("Domain=");
      const cookie = header.split(";")[0]!;
      const me: Person = await a.json();
      const again = await t.request(id, "session", cookie);
      expect(await again.json()).toEqual(me);
      const other = await t.request(id === "xiangan" ? "malaysia" : "xiangan", "session", cookie);
      expect((await other.json()).id).not.toBe(me.id);
      expect(existsSync(join(t.directory, id === "siming" ? "" : id, "campus.sqlite"))).toBe(true);
    }
    for (const [host, origin] of [
      ["localhost", "http://localhost"],
      [domain("xiangan"), "https://" + domain("siming")],
    ]) {
      const res = await fetch(t.endpoint + "session", {
        method: "POST",
        headers: { host, origin },
      });
      expect(res.status).toBe(403);
    }
  } finally {
    await t.close();
  }
});

test("minimal joins set the same cookie without a body, preserve old clients and respect load shedding", async () => {
  const t = server();
  try {
    const join = (id: CampusId, cookie = "") =>
      fetch(t.endpoint + "session", {
        method: "POST",
        headers: {
          host: domain(id),
          origin: "https://" + domain(id),
          prefer: "return=minimal",
          cookie,
        },
      });
    for (const id of campuses) {
      const first = await join(id);
      expect(first.status).toBe(204);
      expect(first.headers.get("cache-control")).toBe("no-store");
      expect(first.headers.get("preference-applied")).toBe("return=minimal");
      expect(await first.text()).toBe("");
      const header = first.headers.get("set-cookie")!;
      expect(header).toContain(id + "_traveler=");
      expect(header).toContain("Path=/api/campus/");
      expect(header).toContain("HttpOnly; SameSite=Strict; Secure");
      const cookie = header.split(";")[0]!;
      const legacy = await t.request(id, "session", cookie);
      expect(legacy.status).toBe(200);
      const person = await legacy.json();
      const again = await join(id, cookie);
      expect(again.status).toBe(204);
      expect(again.headers.get("set-cookie")).toBeNull();
      expect(await (await t.request(id, "session", cookie)).json()).toEqual(person);
    }
    t.hub.campus.guard.adjust(60);
    const busy = await join("xiangan");
    expect(busy.status).toBe(503);
    expect(busy.headers.get("retry-after")).toBe("16");
    expect(busy.headers.get("set-cookie")).toBeNull();
  } finally {
    await t.close();
  }
});

test("20 sockets per campus share a pressure guard but only see, search and chat in their own room", async () => {
  const t = server();
  try {
    const rooms = await Promise.all(
      campuses.map((id) => Promise.all(Array.from({ length: 20 }, () => t.player(id)))),
    );
    for (const group of rooms) {
      const ids = group.map((p) => p.profile.id);
      const [first, second] = group;
      for (const [index, g] of group.entries()) {
        g.send({
          type: "choose",
          list: { pins: [ids[index ^ 1]!], hidden: [] },
          chat: "open",
          pause: true,
        });
        g.send({ type: "list", q: "", offset: 0 });
      }
      const players = await first!.wait("players");
      expect(players.total).toBe(19);
      expect(players.people.every((p) => ids.includes(p.id))).toBe(true);
      await first!.wait("audience", (m) => m.ids.includes(second!.profile.id));
      first!.send({ type: "chat", text: "一起去图书馆吗？", to: [second!.profile.id] });
      expect((await first!.wait("chat")).sent).toBe(1);
      expect((await second!.wait("chat")).from).toEqual(first!.profile);
      for (const g of group) {
        await g.wait("peers", (m) => m.actors.length === 10);
        for (const frame of g.frames) {
          if (frame.type === "peers")
            expect(frame.actors.every((p) => ids.includes(p.id))).toBe(true);
          if (frame.type === "audience")
            expect(frame.ids.every((id) => ids.includes(id))).toBe(true);
          if (frame.type === "chat") expect([first, second]).toContain(g);
        }
      }
    }
    // A busy second below 60% must still deliver chat in every room.
    t.hub.campus.guard.adjust(59.99);
    await Promise.all(rooms.flat().map((p) => p.wait("total", (m) => m.hz === 1)));
    await Bun.sleep(1250);
    for (const [sender, receiver] of rooms) {
      sender!.send({ type: "chat", text: "湖边见", to: [receiver!.profile.id] });
      const msg = await receiver!.wait("chat", (m) => m.text === "湖边见");
      expect(msg.from).toEqual(sender!.profile);
    }
    for (const p of rooms.flat()) {
      expect(p.frames.filter((m) => m.type === "hello")).toHaveLength(1);
      expect(p.frames.some((m) => m.type === "total" && m.hz === 0)).toBe(false);
      p.frames.length = 0; // Only a fresh 1 Hz frame can prove recovery below.
    }
    // Pause the shared VM clock once. No client is forced to redo the handshake.
    t.hub.campus.guard.adjust(60);
    await Promise.all(
      rooms.flat().map((p) => p.wait("total", (m) => m.hz === 0 && m.count === 20)),
    );
    for (let i = 0; i < 8; i++) t.hub.campus.guard.adjust(0);
    await Promise.all(rooms.flat().map((p) => p.wait("total", (m) => m.hz === 1)));
    for (const p of rooms.flat()) expect(p.socket.readyState).toBe(1);
  } finally {
    await t.close();
  }
}, 20000);

test("only Siming accepts a validated opening name before the first hello and preserves the player", async () => {
  const t = server();
  try {
    const join = (id: CampusId, name: unknown, cookie = "") =>
      fetch(t.endpoint + "session", {
        method: "POST",
        headers: {
          host: domain(id),
          origin: "https://" + domain(id),
          "content-type": "application/json",
          cookie,
        },
        body: JSON.stringify({ name }),
      });
    for (const invalid of ["   ", {}, "123456789012345", "<b>角色</b>"]) {
      const rejected = await join("siming", invalid);
      expect(rejected.status).toBe(400);
      expect(rejected.headers.has("set-cookie")).toBe(false);
    }
    const first = await join("siming", "  海风  01 ");
    const cookie = first.headers.get("set-cookie")!.split(";")[0]!;
    const me: Person = await first.json();
    expect(me.name).toBe("海风 01");
    const edited = await join("siming", "厦园旅人", cookie);
    expect(await edited.json()).toEqual({ id: me.id, name: "厦园旅人" });
    expect(edited.headers.has("set-cookie")).toBe(false);
    expect(await (await t.request("siming", "session", cookie)).json()).toEqual({
      id: me.id,
      name: "厦园旅人",
    });
    expect((await (await join("xiangan", "厦园旅人")).json()).name).not.toBe("厦园旅人");
  } finally {
    await t.close();
  }
});
