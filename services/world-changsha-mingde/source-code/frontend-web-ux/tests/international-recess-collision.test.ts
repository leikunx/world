import { expect, test } from "bun:test";
import { revisedGround } from "../src/edition";
import { guided } from "../src/guided";
import { cameraBlocked, canStand, initial, move, readSave, type State } from "../src/navigation";
import { levelY, schoolOf, storey } from "../src/school-plan";
import { places, wings } from "../src/site";

const wing = schoolOf(wings.find((w) => w[0] === "国际部")!);
const recessX = wing.x - (15.2 * wing.width) / 38.4;
const backFace = wing.rear - 1.52;
const lane = -135.06;
const garden = places.find((p) => p.id === "garden")!;
const save = (state: State, landscape?: number) =>
  readSave(JSON.stringify({ v: 1, layout: 6, landscape, ...state }));
const stand = (x: number, z: number, floor: number) => ({
  ...initial(),
  x,
  z,
  rise: floor * storey,
});

test("the recess back is solid in the current school but keeps older editions playable", () => {
  for (let floor = 1; floor < 4; floor++) {
    const state = stand(recessX, lane, floor);
    const y = levelY(floor) + 1.65;
    expect(canStand(state.x, state.z, state.rise)).toBeTrue();
    expect(cameraBlocked(state.x, y, state.z)).toBeFalse();
    expect(cameraBlocked(recessX, y, wing.rear - 1.44)).toBe(revisedGround);
    expect(canStand(recessX, -134.35, state.rise)).toBe(!revisedGround);
    expect(canStand(recessX, -133.4, state.rise)).toBe(!revisedGround);

    state.yaw = Math.PI;
    for (let i = 0; i < 12; i++) move(state, 0.05, 1, 0, 0);
    expect(state.z).toBeGreaterThan(lane + 0.2);
    if (revisedGround) expect(state.z).toBeLessThanOrEqual(backFace - 0.31);
    else expect(state.z).toBeGreaterThan(backFace + 0.3);
    expect(state.rise).toBe(floor * storey);
  }

  for (const floor of [0, 4]) {
    const state = stand(recessX, -134.35, floor);
    expect(canStand(state.x, state.z, state.rise)).toBeTrue();
    expect(save(state, 11)).toEqual(state);
  }
});

test("walking follows the inside of the recess in both directions and the guide reaches the stair and courtyard", () => {
  for (let floor = 1; floor < 4; floor++) {
    const west = wing.left + 0.85;
    const east = recessX + 3;
    for (const [from, to] of [
      [west, east],
      [east, west],
    ] as const) {
      const state = stand(from, lane, floor);
      state.yaw = (Math.sign(to - from) * Math.PI) / 2;
      for (let step = 0; step < 60; step++) {
        const left = Math.abs(to - state.x);
        if (left < 1e-6) break;
        move(state, Math.min(0.05, left / 5.2), 1, 0, 0);
      }
      expect(state.x).toBeCloseTo(to, 6);
      expect(state.rise).toBe(floor * storey);
    }
    for (const x of [west, east]) {
      const state = stand(x, -133.72, floor);
      expect(canStand(state.x, state.z, state.rise)).toBeTrue();
      const log: string[] = [];
      const route = guided(state, garden, (message) => log.push(message));
      expect(route).toBeDefined();
      for (let step = 0; step < 1000 && route!.frame(0.08); step++) {
        expect(canStand(state.x, state.z, state.rise)).toBeTrue();
      }
      expect(log.at(-1)).toBe("已到达 · 教学内院");
      expect([state.x, state.z, state.rise]).toEqual([garden.x, garden.z, 0]);
    }
  }
}, 10000);

test("upper south gallery saves move only where the recess displaced valid earlier poses", () => {
  for (let floor = 1; floor < 4; floor++) {
    const before = {
      ...stand(recessX, -134.35, floor),
      yaw: 1.2,
      pitch: -0.32,
      dusk: true,
      visited: ["gate", "clock"],
    };
    for (const landscape of [undefined, 8, 9, 10, 11]) {
      for (const z of [before.z, -133.4, -133.09]) {
        const old = { ...before, z };
        const restored = save(old, landscape);
        expect(restored).toBeDefined();
        if (revisedGround) {
          expect(restored!.z).toBeLessThanOrEqual(backFace - 0.31);
          expect(restored!.z).toBeGreaterThan(lane);
          expect(restored).toEqual({ ...old, z: restored!.z });
          expect(canStand(restored!.x, restored!.z, restored!.rise)).toBeTrue();
          expect(save(restored!, landscape)).toEqual(restored);
        } else expect(restored).toEqual(old);
      }
      for (const [x, z] of [
        [recessX, lane],
        [recessX, -134.53],
        [recessX + 3, -133.4],
      ] as const) {
        const clear = { ...before, x, z };
        expect(save(clear, landscape)).toEqual(clear);
      }
      expect(save({ ...before, z: wing.rear }, landscape)).toBeUndefined();
      expect(save({ ...before, x: wing.left + wing.pitch, z: -133.18 }, landscape)).toBeUndefined();
      expect(save({ ...before, z: wing.back }, landscape)).toBeUndefined();
      expect(save({ ...before, rise: before.rise + 0.12 }, landscape)).toBeUndefined();
      expect(save({ ...before, rise: 0, altitude: 4, flying: true }, landscape)).toBeUndefined();
    }
  }
});
