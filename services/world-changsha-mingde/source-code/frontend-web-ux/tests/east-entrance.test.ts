import { expect, test } from "bun:test";
import { MeshLambertMaterial } from "three";
import { eastName, schoolTablets } from "../src/east-inscription";
import { landscapeRevision } from "../src/edition";
import { eastRails } from "../src/fixtures";
import { approachRails } from "../src/gate";
import { Builder, facade, type Library } from "../src/kit";
import { preparePaint } from "../src/materials";
import { airBase, allowed, cameraBlocked, initial, move, readSave } from "../src/navigation";

test("the street elevation has four distinct brush drawings in reading order", () => {
  expect(schoolTablets.map((p) => p.glyph).join("")).toBe("明德中学");
  const strokes = new Set<string>();
  let edge = -4.8;
  for (const p of schoolTablets) {
    expect(p.x - 0.48).toBeGreaterThan(edge);
    edge = p.x + 0.48;
    for (const path of p.ink) {
      expect(path).toMatch(/^M[MLQCZ\d ]+Z$/);
      expect(strokes.has(path)).toBe(false);
      strokes.add(path);
    }
  }
  expect(edge).toBeLessThan(3);
});

test("the signature panel paints a filled square seal below the dedication", () => {
  const fills: { color: string; rect: number[] }[] = [];
  const ctx = {
    fillStyle: "",
    fillRect(...rect: number[]) {
      fills.push({ color: this.fillStyle, rect });
    },
    fillText: () => {},
    strokeRect: () => {},
  };
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext: () => ctx }) },
  });
  try {
    let signature: MeshLambertMaterial | undefined;
    eastName((_shape, _color, x, _y, _z, _w, _h, _d, material) => {
      if (x > schoolTablets[3].x + 0.5 && material instanceof MeshLambertMaterial)
        signature = material;
    });
    expect(signature).toBeDefined();
    preparePaint(signature!);
    expect(fills).toEqual([
      { color: "#492932", rect: [0, 0, 128, 256] },
      { color: "#eadfd8", rect: [45, 192, 38, 38] },
    ]);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

test("both quality levels keep the safety signs facing the street, with solid backs and raised caps", () => {
  const plain = new MeshLambertMaterial(),
    sign = new MeshLambertMaterial();
  for (const low of [true, false]) {
    const b = new Builder({ materials: { plain } } as unknown as Library, low);
    approachRails(facade(b, 155, -34, Math.PI / 2), sign);
    const parts = [...b.items.values()];
    const plaques = parts.find((p) => p.mat === sign)!.matrices;
    const caps = parts.find((p) => p.shape === "bead")!.matrices;
    const plates = parts.find((p) => p.shape === "block" && p.mat === plain)!.matrices;
    expect(plaques).toHaveLength(2);
    expect(caps).toHaveLength(6);
    for (const { x, z, span, top } of eastRails) {
      const m = plaques.find((m) => Math.abs(m.elements[14] - z) < 1e-5)!.elements;
      expect(m[8]).toBeGreaterThan(0);
      expect(m[12]).toBeGreaterThan(x);
      const back = plates
        .map((m) => m.elements)
        .find((e) => Math.abs(e[14] - z) < 1e-5 && Math.abs(e[2]) > 0.87 && Math.abs(e[2]) < 1)!;
      expect(back[12] - back[8] / 2).toBeLessThan(m[12] - m[8] / 2);
      expect(back[12] + back[8] / 2).toBeGreaterThan(m[12] - m[8] / 2);
      for (const dz of [-span / 2, 0, span / 2]) {
        const cap = caps.find((m) => Math.abs(m.elements[14] - z - dz) < 1e-5)!.elements;
        expect(cap[12]).toBeCloseTo(x);
        expect(cap[13] + cap[5] / 2).toBeCloseTo(top);
        expect(allowed(x, z + dz)).toBe(false);
        expect(cameraBlocked(x, 0.82, z + dz)).toBe(true);
        expect(allowed(x, z + dz, top - airBase - 0.01)).toBe(false);
        expect(allowed(x, z + dz, top - airBase + 0.01)).toBe(true);
      }
    }
  }
});

test("walk both ways between the yellow rails and through the folding gate", () => {
  for (const z of [-35, -34, -33]) {
    const state = { ...initial(), x: 169, z, yaw: -Math.PI / 2 };
    for (const dir of [1, -1]) {
      for (let n = 0; n < 38; n++) move(state, 0.1, dir, 0, 0);
      expect(state.x).toBeCloseTo(dir === 1 ? 149.24 : 169);
      expect(state.z).toBeCloseTo(z);
    }
  }
});

test("migrate older poses under the new rails only, keeping flight and facing", () => {
  for (const { x, z } of eastRails) {
    for (const altitude of [0, 0.4]) {
      const pose = {
        ...initial(),
        x,
        z,
        yaw: 1.2,
        pitch: -0.2,
        dusk: true,
        altitude,
        flying: altitude > 0,
        visited: ["gate"],
      };
      const load = (landscape: number, u = x) =>
        readSave(JSON.stringify({ ...pose, x: u, layout: 6, landscape, v: 1 }));
      const s = load(6)!;
      expect(s).toEqual({ ...pose, x: s.x, z: s.z });
      expect(allowed(s.x, s.z, altitude)).toBe(true);
      expect(Math.hypot(s.x - x, s.z - z)).toBeLessThan(0.61);
      expect(load(landscapeRevision)).toBeUndefined();
      expect(load(6, x + 1)).toEqual({ ...pose, x: x + 1 });
    }
  }
});
