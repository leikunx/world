import { test, expect } from "bun:test";
import { laterBend, landscapeRevision } from "../src/edition";
import { gym, threshold } from "../src/field-plan";
import {
  courtFace,
  courtVerge,
  courtShutters,
  courtHead,
  courtTrees,
  endCanopies,
} from "../src/gym-court-plan";
import { allowed, readSave, initial, surface } from "../src/navigation";
import { gymDoors } from "../src/gym-plan";

test.skipIf(!laterBend)(
  "screened gym frontage aligns with interior aisles and remains solid above the openings",
  () => {
    for (const [u] of gymDoors) {
      const x = gym.x + u;
      for (let k = 0; k < 181; k++) {
        const z = gym.start + k * 0.05;
        expect(allowed(x, z)).toBeTrue();
        expect(surface(x, z) + 1.8).toBeLessThan(courtHead);
      }
      expect(surface(x, gym.door)).toBeCloseTo(threshold);
      expect(allowed(x, courtFace, 4.5)).toBeFalse();
    }
    for (const p of courtShutters) {
      expect(allowed(p.x, courtFace)).toBeFalse();
      expect(allowed(p.x, courtFace, 4.5)).toBeFalse();
    }
    for (const p of [...courtVerge, ...courtTrees]) expect(allowed(p.x, p.z)).toBeFalse();
    for (const p of endCanopies) {
      expect(allowed(p.x, p.z, 2.7)).toBeFalse();
      // The existing retaining wall excludes a ground pose at the west return.
      expect(allowed(p.x, p.z)).toBe(p.x > gym.x);
      expect(allowed(p.x, p.z, 3.9)).toBeTrue();
    }
  },
);

test.skipIf(!laterBend)(
  "old saves on new gym surfaces recover nearby without changing airborne height or dropping route progress",
  () => {
    const old = [
      [gym.x - 12, 9, 4.7],
      [gym.x, 9, 4.5],
      [gym.x + 8.1, 9, 6.4],
      [gym.x + 2.6, 9, 0],
      [courtVerge[2]!.x, courtVerge[2]!.z, 0],
      [courtTrees[0]!.x, courtTrees[0]!.z, 2.5],
      [endCanopies[0]!.x, endCanopies[0]!.z, 2.7],
    ] as const;
    for (const [x, z, altitude] of old) {
      const saved = {
        ...initial(),
        x,
        z,
        altitude,
        flying: altitude > 0,
        yaw: 0.41,
        dusk: true,
        visited: ["walk"],
      };
      expect(allowed(x, z, altitude)).toBeFalse();
      for (const landscape of [6, 7]) {
        const raw = JSON.stringify({ v: 1, layout: 6, landscape, ...saved });
        const restored = readSave(raw)!;
        expect(restored).toBeDefined();
        expect(Math.hypot(restored.x - x, restored.z - z)).toBeLessThanOrEqual(3.001);
        expect(allowed(restored.x, restored.z, restored.altitude)).toBeTrue();
        expect(restored).toEqual({ ...saved, x: restored.x, z: restored.z });
      }
      expect(
        readSave(JSON.stringify({ v: 1, layout: 6, landscape: landscapeRevision, ...saved })),
      ).toBeUndefined();
    }
  },
);

test.skipIf(!laterBend)(
  "a flyer under the previous 13 m ceiling can move clear of the new lighting rig",
  () => {
    const atLight = {
      ...initial(),
      v: 1,
      layout: 6,
      landscape: 6,
      flying: true,
      x: -49.2,
      z: 50.04,
      altitude: 11.06,
      yaw: 0.41,
      dusk: true,
      visited: ["walk", "gate"],
    };
    expect(allowed(atLight.x, atLight.z, atLight.altitude)).toBeFalse();
    const recovered = readSave(JSON.stringify(atLight))!;
    expect(recovered).toBeDefined();
    expect(recovered).toMatchObject({
      altitude: atLight.altitude,
      flying: true,
      yaw: atLight.yaw,
      dusk: true,
      visited: atLight.visited,
    });
    expect(Math.hypot(recovered.x - atLight.x, recovered.z - atLight.z)).toBeLessThanOrEqual(3);
    expect(allowed(recovered.x, recovered.z, recovered.altitude)).toBeTrue();
    expect(
      readSave(JSON.stringify({ ...atLight, ...recovered, landscape: landscapeRevision })),
    ).toEqual(recovered);
    expect(readSave(JSON.stringify({ ...atLight, landscape: landscapeRevision }))).toBeUndefined();
    expect(readSave(JSON.stringify({ ...atLight, altitude: 11.09 }))).toBeUndefined();
    expect(
      readSave(JSON.stringify({ ...atLight, layout: 3, landscape: undefined })),
    ).toBeUndefined();
  },
);
