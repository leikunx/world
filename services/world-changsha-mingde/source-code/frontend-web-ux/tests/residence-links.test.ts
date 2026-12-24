import { expect, test } from "bun:test";
import { linkLevel } from "../src/covered-plan";
import { residenceCeiling, residenceStorey } from "../src/dorm-plan";
import { connections, linkSupports, residenceLinks } from "../src/fixtures";
import { gallery, linkSection } from "../src/gallery-plan";
import {
  airBase,
  allowed,
  cameraBlocked,
  initial,
  landOrFly,
  move,
  readSave,
  surface,
} from "../src/navigation";
import { clear } from "../src/path";
import { line } from "../src/site";

test("both surveyed paths clear the west arcade and the bridges in both directions", () => {
  for (const id of [470178231, 470178232]) {
    const route = line(id);
    for (const altitude of [0, 1.15]) {
      const st = { ...initial(), x: route[0]![0], z: route[0]![1], altitude, flying: altitude > 0 };
      for (const [x, z] of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
        const length = Math.hypot(x - st.x, z - st.z);
        const n = Math.ceil(length / 0.12);
        st.yaw = Math.atan2(x - st.x, st.z - z);
        expect(clear([st.x, st.z], [x, z])).toBeTrue();
        for (let j = 0; j < n; j++) move(st, length / n / (st.flying ? 19 : 5.2), 1, 0, 0);
        expect(st.x).toBeCloseTo(x, 5);
        expect(st.z).toBeCloseTo(z, 5);
        expect(readSave(JSON.stringify({ v: 1, layout: 5, ...st }))).toEqual(st);
      }
    }
  }
});

test("the two residential spans share five upper storeys and a clear ground crossing", () => {
  for (const link of residenceLinks) {
    const [x, z, , , top] = link;
    const { levels, rise, deck, clearance } = linkSection(link);
    expect(levels).toBe(5);
    expect(rise).toBe(residenceStorey);
    expect(deck).toBeCloseTo(gallery.floor + residenceStorey);
    expect(deck + levels * rise).toBeCloseTo(top, 0);
    expect(clearance).toBeCloseTo(residenceCeiling);
    expect(surface(x, z)).toBeCloseTo(linkLevel);
    expect(cameraBlocked(x, 2, z)).toBeFalse();
    expect(cameraBlocked(x, clearance, z)).toBeTrue();
    for (const [u, v] of linkSupports(link)) expect(allowed(u, v)).toBeFalse();
    const st = { ...initial(), x, z };
    expect(landOrFly(st)).toBeFalse();
    const low = { ...st, flying: true, altitude: 1 };
    move(low, 0.1, 0, 0, 1);
    expect(low.altitude + airBase + 1.8).toBeLessThanOrEqual(clearance);
    expect(landOrFly(low)).toBeTrue();
    expect(low).toMatchObject({ x, z, flying: false, altitude: 0 });
  }
  for (const link of connections.slice(2)) expect(linkSection(link).clearance).toBe(3.63);
});

test("an old low flight lowers only where the new beam obstructs it, once", () => {
  for (const link of residenceLinks) {
    const [x, z, w] = link;
    const max = linkSection(link).clearance - airBase - 1.8;
    for (const layout of [undefined, 2, 3, 4]) {
      for (const altitude of [1, max - 0.01, max + 0.01, 1.5, 1.7, 21]) {
        for (const u of [x - w / 2 - 0.55, x, x + w / 2 + 0.55, x + w / 2 + 0.7]) {
          const state = {
            ...initial(),
            x: u,
            z,
            altitude,
            flying: true,
            visited: ["clock", "gate"],
            dusk: true,
          };
          const saved = readSave(JSON.stringify({ v: 1, layout, ...state }));
          expect(saved).toBeDefined();
          const trapped = altitude > max && altitude < 1.71 && Math.abs(u - x) < w / 2 + 0.6;
          expect(saved).toEqual({ ...state, altitude: trapped ? max - 0.04 : altitude });
          expect(readSave(JSON.stringify({ v: 1, layout: 5, ...saved }))).toEqual(saved);
        }
      }
    }
    const pose = { v: 1, ...initial(), x, z, flying: true, altitude: 1.6 };
    expect(readSave(JSON.stringify({ ...pose, layout: 5 }))).toBeUndefined();
    expect(readSave(JSON.stringify({ ...pose, layout: 4, altitude: 1.75 }))).toBeUndefined();
    const [postX, postZ] = linkSupports(link)[0]!;
    expect(readSave(JSON.stringify({ ...pose, layout: 4, x: postX, z: postZ }))).toBeUndefined();
  }
});
