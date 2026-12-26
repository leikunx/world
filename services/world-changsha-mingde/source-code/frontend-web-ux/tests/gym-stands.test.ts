import { test, expect } from "bun:test";
import { Vector3 } from "three";
import { laterBend, landscapeRevision } from "../src/edition";
import { gymEquipment } from "../src/gym-equipment";
import {
  courtDisplays,
  endStands,
  gameCenter,
  gym,
  playingFloor,
  rackOffset,
  stageDeck,
  stageFrame,
  stands,
  threshold,
} from "../src/gym-plan";
import {
  airBase,
  allowed,
  cameraBlocked,
  footstep,
  initial,
  readSave,
  surface,
} from "../src/navigation";
import { Builder, type Library } from "../src/kit";

test("035 baskets flank the stage on the long edge, with blue stage wings and red opposite seating", () => {
  if (!laterBend) return;
  const materials = Object.fromEntries(
    ["plain", "clear", "lantern", "shadow", "mark"].map((name, id) => [name, { name, id }]),
  );
  for (const low of [true, false]) {
    const b = new Builder({ materials } as unknown as Library, low);
    gymEquipment(b);
    const banks = [...stands, ...endStands];
    const chairs = new Map<number, string[]>();
    const pads: [number, string][] = [];
    const drapes: Vector3[] = [];
    const deck: Vector3[] = [];
    for (const { shape, mat, colors, matrices } of b.items.values()) {
      if (mat.name !== "plain") continue;
      matrices.forEach((m, i) => {
        const point = new Vector3().setFromMatrixPosition(m);
        const { x, z } = point;
        const rgb = colors[i]!;
        if (
          shape === "coping" &&
          Math.abs(Math.abs(x - gameCenter.x) - rackOffset) < 0.001 &&
          Math.abs(z - gameCenter.z) < 0.01
        )
          pads.push([Math.sign(x - gameCenter.x), rgb.r > rgb.b ? "red" : "blue"]);
        if (shape !== "block") return;
        if (rgb.getHex() === 0x941c32) {
          drapes.push(point);
          expect(new Vector3(0, 0, 1).transformDirection(m).z).toBeCloseTo(-1);
        }
        if (rgb.getHex() === 0xa7654e) deck.push(point);
        if (Math.abs(m.elements[5]! - 0.37) > 1e-6) return;
        const bank = banks.findIndex(
          (p) => Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2,
        );
        if (bank < 0) return;
        const row = chairs.get(bank) ?? [];
        row.push(rgb.r > rgb.b ? "red" : "blue");
        chairs.set(bank, row);
      });
    }
    // Positive X is left when facing the stage.
    expect(pads.sort((a, b) => a[0] - b[0])).toEqual([
      [-1, "red"],
      [1, "blue"],
    ]);
    expect(drapes.length).toBeGreaterThan(20);
    for (const part of drapes) {
      expect(Math.abs(part.x - gameCenter.x)).toBeLessThan(rackOffset);
      expect(part.z).toBeGreaterThan(playingFloor.end - 0.75);
    }
    expect(deck).toHaveLength(1);
    expect(deck[0]!.x).toBeCloseTo(gameCenter.x);
    expect(deck[0]!.y + 0.018).toBeCloseTo(threshold + stageDeck.height);
    expect(chairs.size).toBe(banks.length);
    for (const [id, colors] of chairs) {
      const bank = banks[id]!;
      expect(colors).toHaveLength(bank.rows * 15);
      expect(new Set(colors)).toEqual(
        new Set([bank.z < gameCenter.z && bank.yaw === 0 ? "red" : "blue"]),
      );
    }
    const stageWingSides = stands
      .filter((bank) => bank.side > 0)
      .map((bank) => Math.sign(bank.x - gameCenter.x));
    expect(stageWingSides).toEqual([-1, 1]);
    expect(endStands.map((bank) => Math.sign(bank.x - gameCenter.x))).toEqual([-1, -1, 1, 1]);
  }
});

test("035 historical layouts retain the short-wall stage and blue sideline seats", () => {
  if (laterBend) return;
  expect(stageFrame).toEqual([playingFloor.left, gameCenter.z, Math.PI / 2]);
  expect(endStands).toHaveLength(0);
  expect(stands).toHaveLength(8);
  expect(stands.every(({ red, rows }) => !red && rows === 5)).toBeTrue();
  expect(allowed(playingFloor.left + 0.85, gameCenter.z)).toBeFalse();
  expect(allowed(gameCenter.x, playingFloor.end - stageDeck.front + 0.4)).toBeTrue();
});

test("035 new fittings relocate only a previously clear hall save without changing elevation or progress", () => {
  if (!laterBend) return;
  const staged = [
    ...endStands.map(({ x, z }) => ({ x, z, altitude: 0 })),
    { x: stands[0]!.x, z: gym.back + 4.3, altitude: 0 },
    { x: gameCenter.x, z: playingFloor.end - stageDeck.front + 0.4, altitude: 0 },
    { x: gameCenter.x, z: playingFloor.end - 0.98, altitude: 6.2 },
    ...courtDisplays.map(({ frame: [x, z] }) => ({ x, z: z - 1.013, altitude: 5.5 })),
  ];
  for (const { x, z, altitude } of staged) {
    expect(allowed(x, z, altitude)).toBeFalse();
    for (const layout of [4, 5, 6]) {
      const before = {
        ...initial(),
        v: 1,
        x,
        z,
        visited: ["gate", "gym"],
        layout,
        landscape: 6,
        dusk: true,
        pitch: 0.38,
        altitude,
        flying: altitude > 0,
      };
      const after = readSave(JSON.stringify(before))!;
      expect(after).toMatchObject({
        visited: before.visited,
        pitch: 0.38,
        dusk: true,
        altitude,
        flying: before.flying,
      });
      expect(Math.hypot(after.x - x, after.z - z)).toBeLessThan(2.52);
      expect(allowed(after.x, after.z, altitude)).toBeTrue();
      expect(surface(after.x, after.z)).toBeCloseTo(threshold);
      const eyes = (altitude ? airBase + altitude : threshold) + 1.81;
      expect(cameraBlocked(after.x, eyes, after.z)).toBeFalse();
      expect(readSave(JSON.stringify({ ...before, landscape: landscapeRevision }))).toBeUndefined();
      expect(
        readSave(JSON.stringify({ ...before, landscape: landscapeRevision, ...after })),
      ).toEqual(after);
    }
  }
  const before = {
    ...initial(),
    v: 1,
    layout: 6,
    landscape: 6,
    x: stands[2]!.x,
    z: gym.back + 1.4,
  };
  expect(readSave(JSON.stringify(before))).toBeUndefined();
  expect(allowed(playingFloor.left + 0.85, gameCenter.z)).toBeTrue();
});

test("035 the north passage and both run-outs stay walkable in both directions", () => {
  const { x, z } = gameCenter;
  for (const side of [-1, 1]) {
    const aisles = [
      [gym.x, gym.door - 0.5],
      [gym.x, z],
      [x, z + 3.5],
      [x + side * (rackOffset + 2.2), z + 3.5],
      [x + side * (rackOffset + 2.2), z - 3.5],
      [x, z - 3.5],
      [gym.x, gym.back + 3.5],
      [gym.x, gym.door - 0.5],
    ] as const;
    for (const route of [aisles, [...aisles].reverse()]) {
      const [startX, startZ] = route[0]!;
      const state = { ...initial(), x: startX, z: startZ };
      for (let i = 1; i < route.length; i++) {
        const [ax, az] = route[i - 1]!;
        const [bx, bz] = route[i]!;
        const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.15);
        for (let j = 1; j <= steps; j++) {
          const t = j / steps;
          const nextX = ax + (bx - ax) * t;
          const nextZ = az + (bz - az) * t;
          if (!footstep(state, nextX, nextZ)) throw Error(`Blocked at ${nextX}, ${nextZ}`);
        }
      }
      expect(
        readSave(JSON.stringify({ v: 1, layout: 6, landscape: landscapeRevision, ...state })),
      ).toEqual(state);
    }
  }
});
