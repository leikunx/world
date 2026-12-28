import { expect, test } from "bun:test";
import { airBase, allowed, initial, landOrFly, readSave, surface } from "../src/navigation";
import { flightPath } from "../src/flight-transition";
import { track } from "../src/fixtures";

// Characteristic sampling includes the 100 ms simulation cap. Arrival is measured
// at first supported contact, independently of the brief leg recovery afterwards.
for (const hz of [10, 30, 60, 120]) {
  for (const field of [false, true])
    test(`takeoff, flare and controlled touchdown at ${hz} Hz, ${field ? "sunken pitch" : "gate"}`, () => {
      const st = initial();
      if (field) [st.x, st.z] = track;
      const ground = surface(st.x, st.z);
      const start = [st.x, st.z];
      const next = { ...st };
      expect(landOrFly(next)).toBeTrue();
      const up = flightPath(st, next);
      let last = ground;
      for (let i = 0; i < 3 * hz && !up.done; i++) {
        const pose = up.advance(1 / hz);
        expect(pose.height).toBeGreaterThanOrEqual(last - 1e-7);
        expect(pose.height - last).toBeLessThan(22 / hz);
        last = pose.height;
      }
      expect(up.done).toBeTrue();
      expect(last).toBeCloseTo(airBase + 11, 6);
      for (const high of [11, 35, 130]) {
        Object.assign(st, next, { altitude: high });
        const landing = { ...st };
        expect(landOrFly(landing)).toBeTrue();
        const down = flightPath(st, landing);
        let t = 0,
          braked = false,
          inflated = false,
          compressed = false,
          contact = 0;
        last = airBase + high;
        for (let i = 1; i <= 4 * hz && !down.done; i++) {
          const p = down.advance(1 / hz);
          t = i / hz;
          expect(p.height).toBeLessThanOrEqual(last + 1e-7);
          expect(p.height).toBeGreaterThanOrEqual(ground - 1e-7);
          if (p.canopy > 0.98) inflated = true;
          if (p.flare > 0.7 && p.height > ground) braked = true;
          if (!st.flying && !contact) {
            contact = t;
            expect(Math.abs(last - ground)).toBeLessThan(0.18);
          }
          if (!st.flying && p.compression > 0.65) compressed = true;
          last = p.height;
        }
        expect(down.done).toBeTrue();
        expect(contact).toBeGreaterThanOrEqual(2);
        expect(contact).toBeLessThanOrEqual(3);
        expect([braked, inflated, compressed]).toEqual([true, true, true]);
        expect(last).toBeCloseTo(ground, 6);
        expect([st.x, st.z]).toEqual(start);
        expect([st.flying, st.altitude]).toEqual([false, 0]);
        expect(readSave(JSON.stringify({ v: 1, layout: 6, ...st }))).toBeDefined();
      }
    });
}

for (const hz of [10, 30, 60, 120]) {
  test(`Changfeng lifts immediately and respects vertical input at ${hz} Hz`, () => {
    const dt = 1 / hz;
    for (const climb of [-1, 0, 1]) {
      const st = initial();
      [st.x, st.z] = track;
      const ground = surface(st.x, st.z);
      const target = { ...st };
      expect(landOrFly(target)).toBeTrue();
      const path = flightPath(st, target, undefined, true);
      expect(path.advance(0).height).toBe(ground);
      let last = path.advance(dt, climb).height;
      expect(last).toBeGreaterThan(ground + 0.001);
      for (let i = 2; i <= 3 * hz && !path.done; i++) {
        const height = path.advance(dt, i <= Math.round(0.3 * hz) ? climb : 0).height;
        expect(height).toBeGreaterThanOrEqual(ground);
        expect(Math.abs(height - last)).toBeLessThanOrEqual(22 * dt + 1e-8);
        expect(allowed(st.x, st.z, st.altitude)).toBeTrue();
        last = height;
      }
      expect(path.done).toBeTrue();
      expect(last).toBeCloseTo(airBase + 11 + 0.3 * 15 * climb, 7);
      expect([st.x, st.z, st.flying]).toEqual([track[0], track[1], true]);
    }
  });
}

for (const hz of [30, 120]) {
  test(`Changfeng uses common launch phases on two terrain levels at ${hz} Hz`, () => {
    function launch(field: boolean) {
      const state = initial();
      if (field) [state.x, state.z] = track;
      const target = { ...state };
      expect(landOrFly(target)).toBeTrue();
      return { state, path: flightPath(state, target, undefined, true) };
    }
    const gate = launch(false),
      field = launch(true);
    const dt = 1 / hz;
    let differentHeights = false;
    for (let i = 0; i < 2 * hz && !field.path.done; i++) {
      const a = gate.path.advance(dt),
        b = field.path.advance(dt);
      expect(a.launchClimb).toHaveLength(Math.ceil(dt * 60));
      expect(b.launchClimb).toHaveLength(a.launchClimb!.length);
      for (const [index, velocity] of a.launchClimb!.entries()) {
        expect(velocity).toBeCloseTo(b.launchClimb![index]!, 10);
      }
      differentHeights ||= Math.abs(a.height - b.height) > 1;
      expect(gate.path.done).toBe(field.path.done);
    }
    expect(differentHeights).toBeTrue();
    expect(field.path.done).toBeTrue();
  });
}
