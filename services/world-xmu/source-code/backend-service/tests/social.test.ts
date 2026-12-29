import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Database } from "bun:sqlite";
import { Guest, Street } from "@libraries/xmu-multiplayer/presence";
import { Campus } from "@libraries/xmu-multiplayer/room";
import { Guard, cpuTimes } from "@libraries/xmu-multiplayer/pressure";
import { socialStore } from "@libraries/xmu-multiplayer/store";
import {
  validList,
  validMotion,
  cleanName,
  cleanChat,
  type Down,
  type Motion,
  type Up,
} from "@libraries/xmu-multiplayer/protocol";
import { byKey, legacySites } from "../social-sites";
import { startCampus, simingSites } from "../social-server";
const now = 1798100000000,
  day = 86400000;
const gate = legacySites[0]!,
  lake = legacySites[1]!;
const point = byKey.get(gate)!;
const pose: Motion = {
  x: point.walkX,
  z: point.walkZ,
  y: 4,
  yaw: 0,
  speed: 0,
  skin: 0,
  avatar: "changfeng",
  mode: "foot",
  electric: false,
};
const id = (i: number) => i.toString(16).padStart(10, "0").toUpperCase();
function player(i: number, name = "访客" + i) {
  const events: Down[] = [],
    closed: number[] = [];
  const who = new Guest(
    { id: id(i), name },
    (frame) => {
      events.push(JSON.parse(frame));
      return true;
    },
    (code) => closed.push(code),
  );
  function last<T extends Down["type"]>(type: T) {
    return events.filter((e) => e.type === type).at(-1) as Extract<Down, { type: T }>;
  }
  return { who, last, closed, events };
}
const temp = () => mkdtempSync(join(tmpdir(), "campus-test-"));
function pool() {
  const path = temp();
  const store = socialStore(path, simingSites);
  const campus = new Campus(store);
  const join = (i: number) => {
    const p = player(i);
    const { me } = store.session(undefined);
    Object.assign(p.who.me, me);
    campus.arrive(p.who, now);
    const send = (m: Up, t = now) => campus.message(p.who, JSON.stringify(m), t);
    send({ type: "move", pose });
    return { ...p, send };
  };
  return {
    path,
    campus,
    join,
    store,
    close() {
      store.close();
      rmSync(path, { recursive: true, force: true });
    },
  };
}

test("fifteen visitors all see their distant host; pins outrank neighbours, hidden and departed players free their slots", () => {
  const street = new Street();
  const users = Array.from({ length: 17 }, (_, i) => player(i));
  for (const [i, p] of users.entries()) {
    street.add(p.who);
    street.move(p.who, { ...pose, x: i < 2 ? 900 : pose.x + i / 10 });
  }
  for (const p of users.slice(2)) {
    p.who.choose({ pins: [id(1)], hidden: [], inviter: id(0) });
    const list = street.pick(p.who);
    expect(list.length).toBe(10);
    expect(list[0]!.id).toBe(id(0));
    expect(list[1]!.id).toBe(id(1));
    expect(list).not.toContain(p.who);
  }
  const user = users[2]!.who;
  const pins = users.slice(3, 13).map((p) => p.who.id);
  user.choose({ pins, inviter: id(0), hidden: [] });
  expect(street.pick(user).map((p) => p.id)).toEqual([id(0), ...pins.slice(0, 9)]);
  street.remove(users[0]!.who);
  expect(street.pick(user).map((p) => p.id)).toEqual(pins);
  user.choose({ pins: [id(1)], hidden: [id(1), id(3)] });
  expect(street.pick(user).map((p) => p.id)).not.toContain(id(3));
  expect(street.pick(user)[0]!.id).toBe(id(4));
});
test("only moving slots repeat, backpressure retries and a returning identity gets a fresh snapshot", () => {
  const street = new Street();
  const a = player(0),
    b = player(1);
  const frames: Down[] = [];
  let slow = true;
  const c = new Guest(
    { id: id(2), name: "测试" },
    (f) => {
      if (slow) return false;
      frames.push(JSON.parse(f));
      return true;
    },
    () => {},
  );
  for (const p of [a.who, b.who, c]) {
    street.add(p);
    street.move(p, pose);
  }
  street.flush(now);
  expect(frames.length).toBe(0);
  slow = false;
  street.flush(now + 200);
  expect(frames[0]?.type).toBe("peers");
  const count = a.events.length;
  street.flush(now + 2000);
  expect(a.events.length).toBe(count);
  street.move(b.who, { ...pose, x: pose.x + 0.2 });
  street.flush(now + 2200);
  expect(a.last("steps").updates).toEqual([[0, pose.x + 0.2, pose.y, pose.z, 0, 0]]);
  street.move(b.who, { ...pose, mode: "car", electric: true });
  street.flush(now + 2400);
  expect(a.last("peers").actors[0]?.mode).toBe("car");
  street.remove(b.who);
  const replacement = player(1, "重返");
  street.add(replacement.who);
  street.move(replacement.who, pose);
  street.flush(now + 2600);
  street.flush(now + 4600);
  expect(a.last("peers").actors.map((p) => p.name)).toContain("重返");
});
test("CPU policy uses guest-wide busy seconds, drops immediately and recovers slowly", () => {
  const g = new Guard();
  expect(cpuTimes("cpu  2 1 4 83 5 2 2 1 2 3\ncpu0 55")).toEqual({ total: 100, busy: 12 });
  expect(cpuTimes("garbage")).toBeUndefined();
  g.sample({ total: 100, busy: 10 });
  expect(g.sample({ total: 200, busy: 25 })).toBe(5);
  expect(g.sample({ total: 300, busy: 55 })).toBe(3);
  expect(g.adjust(40)).toBe(2);
  expect(g.adjust(50)).toBe(1);
  expect(g.admit).toBe(false);
  expect(g.adjust(60)).toBe(0);
  for (let i = 0; i < 7; i++) expect(g.adjust(1)).toBe(0);
  expect(g.adjust(1)).toBe(1);
  for (let i = 0; i < 24; i++) g.adjust(1);
  expect(g.hz).toBe(5);
  expect(g.sample(undefined)).toBe(0);
});
test("stable nickname snapshots, exact unique counts, rolling windows, top ten and the five cached boards", () => {
  const p = pool(),
    d = p.store;
  try {
    const a = d.session(undefined),
      old = { ...a.me };
    expect(d.identify(old.id)).toBeNull();
    expect(d.session(a.key).me).toEqual(old);
    d.visit(old.id, gate, now);
    d.visit(old.id, gate, now + 1000);
    expect(d.report(gate, now + 1100)).toEqual({ site: gate, total: 0, recent: 1, latest: [] });
    expect(d.stamp([old], gate, now + 2000)[0]!.first).toBe(true);
    d.rename(old.id, "新名字");
    const changed = d.identify(a.key)!;
    expect(d.stamp([changed], gate, now + 3000)[0]!.first).toBe(false);
    expect(d.report(gate, now + 3001).latest[0]!.name).toBe(old.name);
    expect(d.board("all", now + 3001)[0]).toEqual({ key: old.id, name: old.name, score: 1 });
    expect(d.board("week", now + 3001)[0]!.name).toBe(old.name);
    const people = Array.from({ length: 11 }, () => d.session(undefined).me);
    people.forEach((who, i) => d.stamp([who], gate, now + i + 4000));
    const report = d.report(gate, now + 10000);
    expect(report.total).toBe(12);
    expect(report.recent).toBe(12);
    expect(report.latest.length).toBe(10);
    expect(report.latest[0]!.name).toBe(people[10]!.name);
    d.stamp([changed, people[0]!], gate, now + 12000, "first-party");
    d.stamp([changed, people[0]!], gate, now + 13000, "another-party");
    d.stamp([changed], lake, now + 16000);
    d.rename(old.id, "第二个名字");
    expect(d.marks(old.id).find((m) => m.site === gate)).toEqual({
      site: gate,
      at: now + 2000,
      together: true,
    });
    expect(d.board("all", now + 60000)[0]).toEqual({ key: old.id, name: "新名字", score: 2 });
    expect(d.board("week", now + 60000)[0]?.score).toBe(2);
    expect(d.board("team", now + 60000).find((m) => m.key === old.id)).toEqual({
      key: old.id,
      name: "新名字",
      score: 1,
    });
    expect(d.board("places", now + 60000)[0]?.score).toBe(12);
    expect(d.board("today", now + 60000)[0]?.score).toBe(12);
    expect(d.report(gate, now + day + 20000).recent).toBe(0);
    expect(d.board("today", now + day + 20000)).toEqual([]);
    expect(d.board("week", now + 7 * day + 20000)).toEqual([]);
    d.prune(now + day * 8);
    expect(d.report(gate, now + 8 * day).total).toBe(12);
    const read = new Database(join(p.path, "campus.sqlite"), { readonly: true });
    try {
      expect(
        read
          .query("SELECT teamId,COUNT(*) AS n FROM stamps WHERE teamId IS NOT NULL GROUP BY teamId")
          .all(),
      ).toEqual([{ teamId: "first-party", n: 2 }]);
      expect(read.query("SELECT * FROM visits").all()).toEqual([]);
    } finally {
      read.close();
    }
  } finally {
    p.close();
  }
});
test("only present consenting players share one group ID at countdown end; no writes on cancel, expiry or departure", () => {
  const p = pool(),
    c = p.campus;
  try {
    const a = p.join(1),
      b = p.join(2),
      d = p.join(3);
    const request = (t: number) => {
      a.send({ type: "invite", site: gate }, now + t);
      return b.last("offer").invite.token;
    };
    let token = request(1);
    a.send({ type: "shoot", token }, now + 2);
    expect(a.last("timer")).toBeUndefined();
    b.send({ type: "join", token }, now + 3);
    a.send({ type: "cancel", token }, now + 4);
    c.tick(now + 41000);
    expect(p.store.report(gate, now + 41000).total).toBe(0);
    token = request(42000);
    c.tick(now + 82001);
    expect(b.last("end").text).toContain("过期");
    token = request(83000);
    b.send({ type: "join", token }, now + 84000);
    a.send({ type: "shoot", token }, now + 85000);
    b.send({ type: "move", pose: { ...pose, x: 800 } }, now + 85500);
    c.tick(now + 88001);
    expect(a.last("end").text).toContain("离开");
    expect(p.store.marks(a.who.id)).toEqual([]);
    b.send({ type: "move", pose }, now + 100000);
    token = request(106000);
    b.send({ type: "join", token }, now + 106001);
    a.send({ type: "shoot", token }, now + 106002);
    expect(a.last("timer").shot.at).toBe(now + 109002);
    expect(d.last("timer")).toBeUndefined();
    c.tick(now + 109001);
    expect(a.last("picture")).toBeUndefined();
    c.tick(now + 109002);
    expect(a.last("picture").shot.token).toBe(b.last("picture").shot.token);
    expect(b.last("picture").mark.together).toBe(true);
    expect(d.last("picture")).toBeUndefined();
    expect(p.store.report(gate, now + 110000).total).toBe(2);
    c.guard.adjust(60);
    c.tick(now + 111000);
    expect(b.closed).toEqual([4013]);
  } finally {
    p.close();
  }
});
test("player directory is paged and searchable; duplicate tabs, bad motion and remote stamps cannot change the room", () => {
  const p = pool();
  try {
    const a = p.join(1),
      b = p.join(2);
    for (let i = 0; i < 15; i++) p.join(i + 3);
    a.send({ type: "list", q: "", offset: 12 });
    expect(a.last("players").people).toHaveLength(4);
    b.send({ type: "rename", name: "同行伙伴" });
    a.send({ type: "list", q: "同行伙伴", offset: 0 });
    expect(a.last("players").people.map((p) => p.id)).toEqual([b.who.id]);
    a.send({ type: "list", q: b.who.id.toLowerCase(), offset: 0 });
    expect(a.last("players").total).toBe(1);
    const clone = player(2);
    clone.who.me.id = a.who.id;
    p.campus.arrive(clone.who, now);
    p.campus.leave(clone.who);
    expect(clone.closed).toEqual([4002]);
    expect(p.campus.active.get(a.who.id)).toBe(a.who);
    a.send({ type: "stamp", site: lake });
    expect(a.last("mark")).toBeUndefined();
    expect(validMotion({ ...pose, y: NaN })).toBe(false);
    expect(validMotion({ ...pose, x: Infinity })).toBe(false);
    expect(validList({ pins: Array.from({ length: 11 }, (_, i) => id(i)), hidden: [] })).toBe(
      false,
    );
    expect(cleanName(" <hi> ")).toBeUndefined();
    expect(cleanName("  蓝羽  星  ")).toBe("蓝羽 星");
    for (let i = 0; i < 30; i++) a.send({ type: "move", pose });
    expect(a.closed).toContain(4008);
  } finally {
    p.close();
  }
});
test("loopback API requires the configured Origin, protects the session, isolates state and sheds work on overload", async () => {
  const directory = temp(),
    origin = "https://world-xmu.leikunx.com";
  let sample = 100;
  const { server, campus, stop } = startCampus({
    directory,
    port: 0,
    origin,
    sample: () => ({ total: (sample += 100), busy: 0 }),
  });
  const url = new URL("/api/campus/session", server.url);
  try {
    const blocked = await fetch(url, { method: "POST" });
    expect(blocked.status).toBe(403);
    const ok = await fetch(url, { method: "POST", headers: { origin } });
    expect(ok.status).toBe(200);
    expect(Object.keys((await ok.json()) as object).sort()).toEqual(["id", "name"]);
    const cookie = ok.headers.get("set-cookie")!;
    for (const item of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/api/campus/"])
      expect(cookie).toContain(item);
    campus.guard.adjust(28);
    expect((await fetch(url, { method: "POST", headers: { origin } })).status).toBe(200);
    campus.guard.adjust(50);
    const shed = await fetch(url, { method: "POST", headers: { origin } });
    expect(shed.status).toBe(503);
    expect(shed.headers.get("retry-after")).toBe("8");
    campus.guard.adjust(60);
    const paused = await fetch(url, { method: "POST", headers: { origin } });
    expect(paused.status).toBe(503);
    expect(paused.headers.get("retry-after")).toBe("16");
    const health = await fetch(new URL("/api/campus/health", url));
    expect(health.status).toBe(200);
  } finally {
    await stop();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("busy rooms reserve capacity, then follow the stricter guest CPU limit", () => {
  const p = pool();
  try {
    const c = p.campus;
    const guests = Array.from({ length: 300 }, (_, i) => player(i));
    for (const [index, g] of guests.entries()) {
      c.arrive(g.who, now);
      expect(g.last("hello").hz).toBe(index < 99 ? 5 : index < 299 ? 3 : 2);
    }
    c.tick(now + 200);
    expect(guests[0]!.last("total").hz).toBe(2);
    c.guard.adjust(50);
    c.tick(now + 300);
    expect(guests[0]!.last("total").hz).toBe(1);
    for (let i = 0; i < 24; i++) c.guard.adjust(1);
    expect(c.hz).toBe(2);
    c.leave(guests.at(-1)!.who);
    expect(c.hz).toBe(3);
  } finally {
    p.close();
  }
});

test("a busy entrance sends one stamp receipt per arrival and only computes details on request", () => {
  const p = pool();
  try {
    const a = p.join(1),
      b = p.join(2);
    b.send({ type: "visit", site: gate });
    a.send({ type: "stamp", site: gate });
    expect(a.last("mark").first).toBe(true);
    expect(a.last("stats")).toBeUndefined();
    a.send({ type: "info", site: gate });
    expect(a.last("stats").report).toMatchObject({ site: gate, total: 1, recent: 2, here: 2 });
    expect(a.last("stats").report.latest).toHaveLength(1);
    expect(a.last("stats").report.latest[0]!.name).toBe(a.who.me.name);
    expect(b.last("stats")).toBeUndefined();
  } finally {
    p.close();
  }
});

test("a 20-player room parks during a busy second without a reconnect storm, then resumes on the original slots", () => {
  const p = pool(),
    c = p.campus;
  try {
    const players = Array.from({ length: 20 }, (_, i) => p.join(i));
    for (const a of players)
      a.send({ type: "choose", list: { pins: [], hidden: [] }, pause: true, chat: "ready" });
    const me = players[0]!;
    // Twenty avatars share the same coordinate. Pin the mover so taking
    // one step away cannot displace them from the nearest ten.
    me.send({
      type: "choose",
      list: { pins: [players[1]!.who.id], hidden: [] },
      pause: true,
      chat: "ready",
    });
    c.tick(now);
    expect(me.last("peers").actors[0]?.id).toBe(players[1]!.who.id);
    expect(me.last("peers").actors).toHaveLength(10);
    c.guard.adjust(61);
    c.tick(now + 1000);
    expect(c.guard.admit).toBe(false);
    for (const a of players) {
      expect(a.last("total").hz).toBe(0);
      expect(a.closed).toHaveLength(0);
    }
    const count = me.events.length;
    const newcomer = player(55);
    c.arrive(newcomer.who, now + 1200);
    expect(newcomer.closed).toEqual([4013]);
    me.send({ type: "stamp", site: gate }, now + 1300);
    me.send({ type: "rank", board: "all" }, now + 1600);
    for (let i = 1; i <= 7; i++) {
      c.guard.adjust(2);
      c.tick(now + 1000 + i * 1000);
    }
    expect(me.events).toHaveLength(count);
    expect(p.store.marks(me.who.id)).toEqual([]);
    c.guard.adjust(2);
    c.tick(now + 9000);
    for (const a of players) {
      expect(a.last("total")).toMatchObject({ count: 20, hz: 1 });
      expect(a.closed).toHaveLength(0);
      expect(a.events.filter((m) => m.type === "hello")).toHaveLength(1);
    }
    players[1]!.send({ type: "move", pose: { ...pose, x: pose.x + 1 } }, now + 9400);
    c.tick(now + 10000);
    expect(me.last("steps").updates[0]?.[1]).toBe(pose.x + 1);
    expect(c.active.size).toBe(20);
    c.guard.adjust(60);
    c.tick(now + 11000);
    c.tick(now + 55999);
    expect(me.closed).toHaveLength(0);
    c.tick(now + 56000);
    c.tick(now + 57000);
    expect(me.closed).toEqual([4013]);
  } finally {
    p.close();
  }
});

test("chat audience is mutual and bounded, never includes a newly visible player without consent, and follows hiding, mute and departure", () => {
  const p = pool(),
    c = p.campus;
  try {
    const a = p.join(0),
      b = p.join(1),
      stranger = p.join(2);
    const choose = (
      player: typeof a,
      chat?: "ready" | "open",
      hidden: string[] = [],
      pins: string[] = [],
    ) => player.send({ type: "choose", list: { pins, hidden }, pause: true, chat });
    choose(a, "open");
    choose(b, "ready");
    c.tick(now);
    expect(a.last("audience").ids).toEqual([b.who.id]);
    expect(b.last("audience")).toBeUndefined();
    const tell = (to: string[], delta: number, text = "相约  芙蓉湖 🌿") =>
      a.send({ type: "chat", to, text }, now + delta);
    tell([b.who.id, stranger.who.id], 10);
    expect(a.last("chat").sent).toBe(1);
    expect(b.last("chat")).toEqual({
      type: "chat",
      text: "相约 芙蓉湖 🌿",
      from: a.who.me,
      at: now + 10,
    });
    expect(stranger.last("chat")).toBeUndefined();
    tell([b.who.id], 20);
    expect(a.last("chatError").text).toContain("快");
    choose(stranger, "ready");
    c.tick(now + 300);
    expect(a.last("audience").ids).toHaveLength(2);
    tell([b.who.id], 1500);
    expect(stranger.last("chat")).toBeUndefined();
    choose(b, "ready", [a.who.id]);
    tell([b.who.id], 3000);
    expect(a.last("chatError").text).toContain("没有同伴");
    c.tick(now + 3100);
    expect(a.last("audience").ids).toEqual([stranger.who.id]);
    choose(stranger);
    c.tick(now + 3500);
    expect(a.last("audience").ids).toEqual([]);
    choose(b, "ready");
    c.tick(now + 3700);
    expect(a.last("audience").ids).toEqual([b.who.id]);
    b.send({ type: "move", pose: { ...pose, x: 800 } }, now + 4000);
    choose(a, "open", [], [b.who.id]);
    c.tick(now + 4100);
    expect(a.last("audience").ids).toEqual([]);
    choose(b, "ready", [], [a.who.id]);
    c.tick(now + 4200);
    expect(a.last("audience").ids).toEqual([b.who.id]);
    c.leave(b.who);
    c.tick(now + 4400);
    expect(a.last("audience").ids).toEqual([]);
    expect(p.store.marks(a.who.id)).toEqual([]);
    expect(b.events.filter((m) => m.type === "chat")).toHaveLength(2);
    expect(cleanChat("  🌴\n凤凰花\t开  ")).toBe("🌴 凤凰花 开");
    expect(cleanChat("    \u200b\u0000")).toBeUndefined();
    expect(cleanChat("🎓".repeat(120))).toBe("🎓".repeat(120));
    expect(cleanChat("字".repeat(121))).toBeUndefined();
    expect(cleanChat(["hi"])).toBeUndefined();
  } finally {
    p.close();
  }
});

test("private greetings never fan out, receipts belong to one live pair, and old clients stay public only", () => {
  const room = pool();
  try {
    const a = room.join(1),
      b = room.join(2),
      third = room.join(3),
      old = room.join(4);
    const ready = (p: typeof a, chat?: "ready" | "open", hidden: string[] = []) =>
      p.send({ type: "choose", list: { pins: [], hidden }, chat, direct: p !== old }, now);
    ready(a, "open");
    ready(b, "ready");
    ready(third, "open");
    ready(old, "open");
    room.campus.street.flush(now);
    expect(a.last("audience").direct).toEqual(expect.arrayContaining([b.who.id, third.who.id]));
    expect(a.last("audience").direct).not.toContain(old.who.id);
    expect(old.last("audience").direct).toBeUndefined();
    const wave = { type: "whisper" as const, to: b.who.id, text: "一起去芙蓉湖吗？", wave: true };
    a.send(wave);
    const first = b.last("chat");
    expect(first.text).toBe(wave.text);
    expect(first.direct?.wave).toBe(true);
    expect(first.direct?.peer).toEqual(a.who.me);
    expect(a.last("chat").direct?.peer).toEqual(b.who.me);
    expect(a.last("chat").id).toBe(first.id!);
    expect(a.last("chat").delivered).toBeUndefined();
    expect(third.last("chat")).toBeUndefined();
    expect(old.last("chat")).toBeUndefined();
    const delivery = {
      type: "receipt" as const,
      ids: [first.id!],
      state: "delivered" as const,
    };
    const viewed = { ...delivery, state: "viewed" as const };
    third.send(delivery);
    b.send(viewed);
    expect(a.last("receipt")).toBeUndefined();
    b.send(delivery);
    b.send(delivery);
    expect(a.last("receipt")).toMatchObject({ id: first.id!, state: "delivered" });
    b.send(viewed);
    expect(a.last("receipt").state).toBe("delivered");
    ready(b, "open");
    b.send(viewed);
    b.send(delivery);
    expect(a.last("receipt").state).toBe("viewed");
    expect(a.events.filter((m) => m.type === "receipt")).toHaveLength(2);
    expect(third.last("receipt")).toBeUndefined();
    a.send(wave, now + 400);
    expect(a.last("chatError").text).toContain("快");
    a.send(wave, now + 1500);
    expect(a.last("chatError").text).toContain("招呼");
    b.send({ ...wave, wave: false, to: a.who.id, text: "好呀！" }, now + 2000);
    expect(a.last("chat").text).toBe("好呀！");
    ready(a, "ready");
    const answer = { ...wave, wave: false, text: "在路上" };
    a.send(answer, now + 4100);
    expect(b.last("chat").text).toBe(answer.text);
    ready(b, "open", [a.who.id]);
    b.send({ ...delivery, ids: [b.last("chat").id!] }, now + 4500);
    expect(a.events.filter((m) => m.type === "receipt")).toHaveLength(2);
    a.send(answer, now + 6000);
    ready(b, undefined);
    a.send(answer, now + 8000);
    a.send({ ...answer, to: old.who.id }, now + 10000);
    a.send({ ...answer, to: "" }, now + 12000);
    expect(old.last("chat")).toBeUndefined();
    expect(third.last("chat")).toBeUndefined();
    expect(b.events.filter((m) => m.type === "chat")).toHaveLength(3);
    expect(a.last("chatError")).toBeDefined();
    ready(b, "open");
    ready(a, "open");
    room.campus.street.flush(now + 14000);
    a.send({ type: "chat", to: [old.who.id], text: "你好" }, now + 16000);
    expect(old.last("chat").direct).toBeUndefined();
    expect(old.last("chat").text).toBe("你好");
  } finally {
    room.close();
  }
});

test("nearby receipts report counts without reader identities and cannot follow an old connection", () => {
  const room = pool();
  try {
    const [a, b, c] = [room.join(1), room.join(2), room.join(3)] as const;
    const open = {
      type: "choose" as const,
      chat: "open" as const,
      direct: true,
      list: { pins: [], hidden: [] },
    };
    for (const p of [a, b, c]) p.send(open);
    room.campus.street.flush(now);
    const say = { type: "chat" as const, to: [b.who.id, c.who.id], text: "准备出发" };
    a.send(say);
    const key = a.last("chat").id!;
    expect(key).toBeTruthy();
    expect(a.last("chat").sent).toBe(2);
    expect(b.last("chat").id).toBe(key);
    expect(c.last("chat").id).toBe(key);
    const ack = { type: "receipt" as const, state: "delivered" as const, ids: [key, key] };
    a.send(ack);
    expect(a.last("receipt")).toBeUndefined();
    b.send(ack);
    c.send(ack);
    b.send({ ...ack, state: "viewed" });
    const frames = a.events.filter((m) => m.type === "receipt");
    expect(frames).toHaveLength(3);
    expect(frames[2]).toEqual({ type: "receipt", id: key, state: "viewed" });
    expect(b.last("receipt")).toBeUndefined();
    expect(c.last("receipt")).toBeUndefined();
    for (let i = 1; i <= 42; i++) a.send(say, now + i * 1500);
    expect(b.who.inbox.size).toBe(40);
    expect(c.who.inbox.has(key)).toBe(false);
    expect(c.who.inbox.size).toBe(40);
    const current = a.last("chat").id!;
    room.campus.leave(a.who);
    const replacement = player(11);
    Object.assign(replacement.who.me, a.who.me);
    room.campus.arrive(replacement.who, now + 70000);
    room.campus.message(replacement.who, JSON.stringify(open), now + 70000);
    b.send({ ...ack, ids: [current] }, now + 71000);
    expect(replacement.last("receipt")).toBeUndefined();
    expect(a.events.filter((m) => m.type === "receipt")).toHaveLength(3);
    b.send({ ...open, chat: undefined }, now + 72000);
    expect(b.who.inbox.size).toBe(0);
  } finally {
    room.close();
  }
});

test("twenty chatters can exchange messages with at most ten peers and idle ticks do not rerun delivery", () => {
  const p = pool(),
    c = p.campus;
  try {
    const players = Array.from({ length: 20 }, (_, i) => p.join(i));
    for (const a of players)
      a.send({ type: "choose", list: { pins: [], hidden: [] }, chat: "open" });
    c.tick(now);
    const a = players[0]!,
      ids = a.last("audience").ids;
    for (const peer of players) {
      expect(peer.last("audience").ids).toHaveLength(10);
      expect(peer.last("audience").ids).not.toContain(peer.who.id);
    }
    a.send({ type: "chat", text: "欢迎", to: ids });
    expect(a.last("chat").sent).toBe(10);
    expect(players.slice(1).filter((x) => x.last("chat"))).toHaveLength(10);
    a.send({ type: "chat", text: "在吗", to: players.map((x) => x.who.id) }, now + 2000);
    expect(a.last("chatError").text).toContain("重新选择");
    const counts = players.map((p) => p.events.length);
    for (let t = 1; t <= 40; t++) c.tick(now + 2000 + t * 200);
    expect(players.map((p) => p.events.length)).toEqual(counts);
    c.leave(a.who);
    c.tick(now + 11000);
    for (const peer of players.slice(1)) {
      expect(peer.last("audience").ids).toHaveLength(10);
      expect(peer.last("audience").ids).not.toContain(a.who.id);
    }
  } finally {
    p.close();
  }
});

test("only a recorded centre stamp authorises a shared paddle, including on reconnect", () => {
  const service = pool();
  try {
    const { who, send } = service.join(1);
    const water = byKey.get("watersports")!;
    const ride: Motion = { ...pose, mode: "boat", paddle: "kayak" };
    expect(validMotion({ ...ride, mode: "foot" })).toBe(false);
    expect(validMotion({ ...ride, paddle: "canoe" } as unknown as Motion)).toBe(false);
    send({ type: "stamp", site: gate });
    send({ type: "stamp", site: water.key }); // still at the gate
    send({ type: "move", pose: ride });
    expect(who.pose?.paddle).toBeUndefined();
    ride.x = water.walkX;
    ride.z = water.walkZ;
    ride.y = 41.3;
    send({ type: "move", pose: ride });
    send({ type: "visit", site: water.key });
    expect(who.paddleStamp).toBe(false);
    send({ type: "stamp", site: water.key });
    send({ type: "move", pose: ride });
    expect(who.pose?.paddle).toBe("kayak");
    const style = who.style;
    send({ type: "move", pose: { ...ride, paddle: "sup" } });
    expect(who.style).toBeGreaterThan(style);
    expect(JSON.parse(who.full()).paddle).toBe("sup");
    // A foreground handover reuses the same player. Refresh its authorisation
    // from the recorded stamp without changing the pose or adding a second seat.
    const incoming = player(4).who;
    Object.assign(incoming.me, who.me);
    who.paddleStamp = false;
    const active = service.campus.arrive(incoming, now + 1000, true);
    expect(active).toBe(who);
    expect(active?.paddleStamp).toBe(true);
    expect(active?.pose?.paddle).toBe("sup");
    expect(service.campus.active.size).toBe(1);
    service.campus.leave(who);
    const reconnect = player(3).who;
    Object.assign(reconnect.me, who.me);
    service.campus.arrive(reconnect, now + 2000);
    expect(reconnect.paddleStamp).toBe(true);
    expect(service.join(2).who.paddleStamp).toBe(false);
  } finally {
    service.close();
  }
});
