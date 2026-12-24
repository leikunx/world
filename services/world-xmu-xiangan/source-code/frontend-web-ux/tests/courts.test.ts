import { expect, test } from "bun:test";
import { Group } from "three";
import { phaseTwo } from "../phase-two";
import { courts } from "../courts";
import { surface } from "../play";
import { elevation } from "../elevation";

test("XA14 singles sidelines and service boxes respect tennis doubles alleys and volleyball attack lines", () => {
  const model = new Group();
  courts(model);
  const height = surface(model);
  const level = (x: number, z: number) => height(x, z)! - elevation(x, z);
  for (const s of [-1, 1]) {
    expect(level(514 + s * 4.115, -316)).toBeCloseTo(0.525, 3);
    expect(level(516, -319 + s * 6.4)).toBeCloseTo(0.525, 3);
    expect(level(519, -319 + s * 6.4)).toBeCloseTo(0.51, 3);
    for (const x of [479, 493, 507, 521, 535, 549]) {
      expect(level(x + s * 4.5, -383)).toBeCloseTo(0.525, 3);
      expect(level(x, -387 + s * 3)).toBeCloseTo(0.525, 3);
      expect(level(x, -387 + s * 9)).toBeCloseTo(0.525, 3);
      expect(level(x, -387 + s * 4)).toBeCloseTo(0.51, 3);
      expect(level(x, -387)).toBeCloseTo(2.94, 3);
    }
  }
});

test("XA14 court levels and clear space beneath all thirty backboards", () => {
  const model = new Group();
  courts(model);
  const height = surface(model);
  for (let i = -2; i <= 2; i++) {
    for (const z of [-319, -356]) {
      const x = 514 + i * 17;
      expect(height(x + 2, z + 3)! - elevation(x, z)).toBeCloseTo(0.51);
      expect(height(x, z)! - elevation(x, z)).toBeCloseTo(0.51 + 0.914, 2);
    }
    for (const z of [-248, -216, -184]) {
      const x = 514 + i * 17.5;
      for (const s of [-1, 1]) {
        expect(height(x, z + s * 12.85)! - elevation(x, z)).toBeCloseTo(0.522);
        expect(height(x, z + s * 15.1)! - elevation(x, z)).toBeGreaterThan(3);
      }
    }
  }
});

test("phase two has four full courts, a half court and clear paths under hoops and goals", () => {
  const group = new Group();
  phaseTwo(group);
  const h = surface(group);
  const base = elevation(-933, -349);
  for (const [x, z] of [
    [-918, -457],
    [-901, -457],
    [-884, -457],
    [-884, -489],
    [-901, -473],
  ]) {
    for (const s of z === -473 ? [-1] : [-1, 1]) {
      expect(h(x, z + s * 12.425)! - base).toBeCloseTo(5.168, 2);
      expect(h(x, z + s * 15.14)! - base).toBeGreaterThan(8);
    }
  }
  for (const s of [-1, 1]) {
    expect(h(-933, -349 + s * 52.5)! - base).toBeLessThan(0.3);
    expect(h(-933 + 3.72, -349 + s * 52.5)! - base).toBeCloseTo(2.65, 2);
    expect(h(-933, -349 + s * 32.35)! - base).toBeCloseTo(0.23, 2);
  }
  for (const [x, z] of [
    [-926, -445],
    [-876, -471],
    [-959, -442],
    [-948, -443],
  ]) {
    expect(h(x, z)! - base).toBeLessThan(5.2);
    expect(h(x, z)! - base).toBeGreaterThan(4.9);
  }
  for (let i = 0; i <= 8; i++) {
    expect(h(-933 + 36.5 + i * 1.22, -349)! - base).toBeCloseTo(0.17, 2);
  }
});
