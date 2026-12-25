import { expect, test } from "bun:test";
import { airBase, initial, landOrFly, readSave, surface } from "../src/navigation";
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
