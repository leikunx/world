import { expect, test } from "bun:test";
import { Color, MeshLambertMaterial, Raycaster, Vector3 } from "three";
import { angleIndex, landing, locate } from "../src/atlas/catalog";
import { clockPlaqueHref } from "../src/atlas/clock-plaque";
import { tower } from "../src/gate";
import { Builder, normalizedSolid, type Library } from "../src/kit";
import { surface } from "../src/navigation";
import { scultaSolids } from "../src/sculta-solids";

const geometry = scultaSolids(
  await Bun.file(new URL("../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
);
for (const [name, solid] of geometry) geometry.set(name, normalizedSolid(solid));

for (const low of [true, false]) {
  test(`the clock portico has two visible rows of round lights (${low ? "low" : "high"} quality)`, () => {
    const materials = Object.fromEntries(
      ["plain", "brick", "clear", "glass", "gallery", "stone", "lantern", "roof"].map((name) => [
        name,
        new MeshLambertMaterial({ name }),
      ]),
    );
    const builder = new Builder({ materials, geometry } as unknown as Library, low);
    const document = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { createElement: () => ({}) },
    });
    try {
      tower(builder);
    } finally {
      if (document) Object.defineProperty(globalThis, "document", document);
      else Reflect.deleteProperty(globalThis, "document");
    }

    const round = builder.items.get("column:" + materials.lantern!.id)!;
    const lensTint = new Color(0xfff7ea);
    const lenses = round.matrices.filter((_, i) => round.colors[i]!.equals(lensTint));
    expect(lenses).toHaveLength(10);
    const centers = lenses.map((matrix) => new Vector3(0, -0.5, 0).applyMatrix4(matrix));
    const frontX = Math.max(...centers.map(({ x }) => x));
    const rearX = Math.min(...centers.map(({ x }) => x));
    const panels = builder.items.get("block:" + materials.lantern!.id)!;
    const panelTint = new Color(0xdbd8cb);
    const panelCenters = panels.matrices.flatMap((matrix, i) =>
      panels.colors[i]!.equals(panelTint) ? [new Vector3().setFromMatrixPosition(matrix)] : [],
    );
    expect(panelCenters).toHaveLength(4);
    for (const { x } of panelCenters) {
      expect(x).toBeLessThan(frontX);
      expect(x).toBeGreaterThan(rearX);
    }
    for (const x of [frontX, rearX]) {
      const row = centers.filter((p) => Math.abs(p.x - x) < 0.001);
      expect(row).toHaveLength(5);
      expect(row.reduce((sum, p) => sum + p.z, 0) / row.length).toBeCloseTo(-34, 3);
    }

    const query = new URL(clockPlaqueHref, "http://localhost").searchParams;
    const stop = landing(locate(query.get("place"))!, angleIndex(query.get("angle")));
    const eye = new Vector3(stop.x, surface(stop.x, stop.z) + 1.69, stop.z);
    const model = builder.build("钟楼");
    model.updateMatrixWorld();
    for (const center of centers) {
      expect(center.y).toBeGreaterThan(6.94);
      const sight = center.clone().sub(eye);
      const distance = sight.length();
      const ray = new Raycaster(eye, sight.normalize(), 0, distance + 0.001);
      expect(ray.intersectObjects(model.children)[0]?.object.name).toBe("钟楼 · column · lantern");
    }
  });
}
