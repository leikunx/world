import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Vector3, type Matrix4 } from "three";
import { openBook } from "../src/court-art";
import { laterBend, revisedGround } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { allowed } from "../src/navigation";
import { scultaSolids } from "../src/sculta-solids";

const geometry = scultaSolids(
  await Bun.file(new URL("../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
);
for (const shape of ["lionFacet", "column", "branch", "bead", "folio", "plinth"]) {
  const mesh = geometry.get(shape)!.clone().center();
  const size = mesh.boundingBox!.getSize(new Vector3());
  geometry.set(shape, mesh.scale(1 / size.x, 1 / size.y, 1 / size.z));
}

const materials = Object.fromEntries(
  ["plain", "stone", "bronze"].map((name) => [name, new MeshLambertMaterial({ name })]),
);

function bookParts(low: boolean) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({}) },
  });
  const b = new Builder({ geometry, materials } as unknown as Library, low);
  try {
    openBook(b);
    return [...b.items.values()];
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

function bounds(shape: string, matrix: Matrix4) {
  const positions = geometry.get(shape)!.getAttribute("position");
  const box = new Box3();
  const vertex = new Vector3();
  for (let i = 0; i < positions.count; i++)
    box.expandByPoint(vertex.fromBufferAttribute(positions, i).applyMatrix4(matrix));
  return box;
}

test("both quality levels keep the folio and bed a rising stone cluster inside the plinth", () => {
  for (const low of [true, false]) {
    const parts = bookParts(low);
    const folios = parts
      .filter(({ shape }) => shape === "folio")
      .flatMap(({ matrices }) => matrices)
      .map((m) => bounds("folio", m));
    expect(folios).toHaveLength(2);
    expect(folios[0]!.min.y).toBeCloseTo(0.489, 6);
    expect(folios[0]!.max.y).toBeCloseTo(2.39, 6);
    expect(folios[1]!.min.z).toBeCloseTo(-36.085, 6);
    expect(folios[1]!.max.x).toBeCloseTo(99.617, 6);

    const rockwork = parts.find(({ mat }) => mat.name === "bookStone");
    if (!laterBend) {
      expect(rockwork).toBeUndefined();
      expect(parts.find(({ shape }) => shape === "plinth")!.matrices).toHaveLength(7);
      expect(parts.find(({ shape }) => shape === "branch")!.matrices).toHaveLength(2);
      continue;
    }
    expect(rockwork?.shape).toBe("lionFacet");
    expect(rockwork!.matrices.length).toBeGreaterThan(7);
    let cupHeight = 0;
    let folioHeight = 0;
    for (const m of rockwork!.matrices) {
      const { min, max } = bounds("lionFacet", m);
      expect(min.x).toBeGreaterThan(97.755);
      expect(max.x).toBeLessThan(100.245);
      expect(min.z).toBeGreaterThan(-36.325);
      expect(max.z).toBeLessThan(-31.675);
      expect(min.y).toBeLessThan(0.52);
      if (m.elements[14]! > -32.6) cupHeight = Math.max(cupHeight, max.y);
      if (m.elements[14]! < -33.6) folioHeight = Math.max(folioHeight, max.y);
    }
    expect(cupHeight).toBeGreaterThan(0.9);
    expect(folioHeight - cupHeight).toBeGreaterThan(0.6);
    expect(folioHeight).toBeLessThan(folios[0]!.max.y);
  }
});

test.skipIf(!laterBend)(
  "both quality levels seat a high brush and two slanted forms in the rim",
  () => {
    for (const low of [true, false]) {
      const parts = bookParts(low);
      const cup = parts.find(({ shape, mat }) => shape === "column" && mat.name === "bronze")!;
      const rim = bounds("column", cup.matrices[1]!);
      const tips = parts.find(({ shape, mat }) => shape === "bead" && mat.name === "bronze")!;
      const brush = parts.find(({ shape }) => shape === "brushTip");
      expect(tips.matrices).toHaveLength(revisedGround ? 2 : 3);
      expect(brush?.matrices.length).toBe(revisedGround ? 1 : undefined);
      const tall = brush?.matrices[0] ?? tips.matrices[0]!;
      const [pointed, blunt] = tips.matrices.slice(-2);
      const high = bounds(brush?.shape ?? "bead", tall);
      expect(high.max.y).toBeGreaterThan(2.9);
      expect(high.max.y).toBeLessThan(2.98);
      expect(high.min.x).toBeGreaterThan(99.21 - 0.14);
      expect(high.max.x).toBeLessThan(99.21 + 0.14);
      expect(high.min.z).toBeGreaterThan(-32.33 - 0.14);
      expect(high.max.z).toBeLessThan(-32.33 + 0.14);
      expect(high.min.y).toBeLessThan(bounds("column", cup.matrices[3]!).max.y);
      if (brush) {
        const profile = geometry.get("brushTip")!.getAttribute("position");
        let shoulder = 0;
        let upper = 0;
        let apex = 0;
        for (let i = 0; i < profile.count; i++) {
          const y = profile.getY(i);
          const radius = Math.hypot(profile.getX(i), profile.getZ(i));
          if (y < -0.23) shoulder = Math.max(shoulder, radius);
          if (y > 0.25) upper = Math.max(upper, radius);
          if (y > 0.49) apex = Math.max(apex, radius);
        }
        expect(shoulder).toBeGreaterThan(0.45);
        expect(upper).toBeLessThan(shoulder * 0.3);
        expect(apex).toBeLessThan(1e-6);
      }
      const end = (m: Matrix4, y: number) => new Vector3(0, y, 0).applyMatrix4(m);
      const topPointed = end(pointed!, 0.5);
      const topBlunt = end(blunt!, 0.5);
      for (const m of [pointed!, blunt!]) {
        const at = end(m, -0.5);
        expect(at.y).toBeLessThan(rim.max.y);
        expect(Math.hypot(at.x - 99.214, at.z + 32.42)).toBeLessThan(0.18);
        expect(at.z - end(m, 0.5).z).toBeGreaterThan(0.12);
      }
      expect(topPointed.y - topBlunt.y).toBeGreaterThan(0.09);
      expect(topPointed.z - topBlunt.z).toBeGreaterThan(0.12);
      expect(new Vector3().setFromMatrixColumn(pointed!, 0).length()).toBeLessThan(
        new Vector3().setFromMatrixColumn(blunt!, 0).length() * 0.65,
      );
    }
  },
);

test("the sculpture still blocks the plinth footprint with open paving on every side", () => {
  expect(allowed(99, -34)).toBeFalse();
  expect(allowed(99.214, -32.328, 2.74)).toBeFalse();
  expect(allowed(99.214, -32.328, 3.08)).toBeTrue();
  for (let z = -37.6; z <= -30.4; z += 0.15) {
    expect(allowed(96.88, z)).toBeTrue();
    expect(allowed(101.12, z)).toBeTrue();
  }
  for (let x = 96.88; x <= 101.12; x += 0.15) {
    expect(allowed(x, -37.6)).toBeTrue();
    expect(allowed(x, -30.4)).toBeTrue();
  }
});
