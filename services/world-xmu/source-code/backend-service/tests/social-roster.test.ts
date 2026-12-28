import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Guest } from "@libraries/xmu-multiplayer/presence";
import type { Down, Motion } from "@libraries/xmu-multiplayer/protocol";
import type { Campus } from "@libraries/xmu-multiplayer/room";
import { characters, isCharacter } from "../characters";
import { startCampus } from "../social-server";
import { byKey, legacySites } from "../social-sites";

const site = legacySites[0]!;
const point = byKey.get(site)!;
const time = 1798100000000;
const base: Motion = {
  x: point.walkX,
  z: point.walkZ,
  y: 4,
  yaw: 0,
  speed: 0,
  mode: "foot",
  avatar: "lanyu",
  skin: 0,
  electric: false,
};

function traveler(campus: Campus) {
  const { me } = campus.db.session(undefined);
  const frames: Down[] = [];
  const guest = new Guest(
    me,
    (frame) => {
      frames.push(JSON.parse(frame));
      return true;
    },
    () => {},
  );
  campus.arrive(guest, time);
  return {
    guest,
    send: (frame: object, now: number) => campus.message(guest, JSON.stringify(frame), now),
    last<T extends Down["type"]>(type: T) {
      return frames.filter((frame) => frame.type === type).at(-1) as Extract<Down, { type: T }>;
    },
  };
}

test("Siming sends all roster styles in peer snapshots and freezes the agreed photo costumes", async () => {
  const directory = mkdtempSync(join(tmpdir(), "siming-social-roster-"));
  const { campus, stop } = startCampus({
    directory,
    port: 0,
    sample: () => ({ total: 100, busy: 0 }),
  });
  try {
    const host = traveler(campus);
    const other = traveler(campus);
    const legacy = { ...base, avatar: "changfeng" as const, skin: 3 };
    host.send({ type: "move", pose: legacy }, time);
    let now = time;
    for (const skin of [0, 1, 2]) {
      for (const character of Object.keys(characters).filter(isCharacter)) {
        if (character === "ironman" && skin === 2) continue;
        now += 200;
        const avatar = character === "changfeng" ? "changfeng" : "lanyu";
        const look: Motion = {
          ...base,
          avatar,
          skin,
          ...(character === avatar ? {} : { character }),
        };
        other.send({ type: "move", pose: { ...look, clothes: "unrecognized" } }, now);
        campus.tick(now);
        expect(host.last("peers").actors).toEqual([{ ...other.guest.me, ...look }]);
      }
    }
    const look = { ...base, character: "qitang", skin: 2 };
    now += 200;
    other.send({ type: "move", pose: look }, now);
    for (const invalid of [
      { ...look, character: "ironman", skin: 2 },
      { ...look, character: "../hero" },
      { ...look, character: "constructor" },
      { ...look, character: "changfeng" },
      { ...look, character: null },
      { ...look, skin: 3 },
      { ...look, skin: 1.5 },
      { ...look, avatar: "changfeng" },
    ]) {
      other.send({ type: "move", pose: invalid }, now);
      expect(other.guest.pose).toEqual(look);
    }
    campus.tick(now);
    expect(host.last("peers").actors[0]?.character).toBe("qitang");
    now += 200;
    other.send({ type: "move", pose: { ...look, x: look.x + 0.5 } }, now);
    campus.tick(now);
    expect(host.last("steps").updates[0]?.[1]).toBe(look.x + 0.5);
    now += 200;
    other.send({ type: "move", pose: look }, now);
    host.send({ type: "invite", site }, now);
    const { token } = other.last("offer").invite;
    other.send({ type: "join", token }, now);
    host.send({ type: "shoot", token }, now);
    const { shot } = host.last("timer");
    expect(shot.people).toEqual([
      { ...host.guest.me, ...legacy },
      { ...other.guest.me, ...look },
    ]);
    other.send({ type: "move", pose: { ...look, character: "yelan", skin: 0 } }, now + 1000);
    campus.tick(shot.at);
    expect(other.last("picture").shot).toEqual(shot);
    expect(host.last("picture").shot).toEqual(shot);
  } finally {
    await stop();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("another campus keeps the legacy avatar and ignores the Siming field", async () => {
  const directory = mkdtempSync(join(tmpdir(), "xiangan-social-roster-"));
  const { campus, stop } = startCampus({
    directory,
    campus: "xiangan",
    port: 0,
    sample: () => ({ total: 100, busy: 0 }),
  });
  try {
    const host = traveler(campus);
    const other = traveler(campus);
    host.send({ type: "move", pose: base }, time);
    other.send({ type: "move", pose: { ...base, character: "qingxian", skin: 1 } }, time);
    campus.tick(time);
    expect(host.last("peers").actors).toEqual([{ ...other.guest.me, ...base, skin: 1 }]);
  } finally {
    await stop();
    rmSync(directory, { recursive: true, force: true });
  }
});
