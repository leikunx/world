import { expect, test } from "bun:test";
import { MeshLambertMaterial, PerspectiveCamera, Vector3, type Matrix4 } from "three";
import { openBook } from "../src/court-art";
import { laterBend, revisedGround } from "../src/edition";
import { Builder, normalizedSolid, type Library } from "../src/kit";
import { scultaSolids } from "../src/sculta-solids";

const solids = scultaSolids(
  await Bun.file(new URL("../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
);
const geometry = new Map([["bead", normalizedSolid(solids.get("bead")!)]]);
const materials = Object.fromEntries(
  ["plain", "stone", "bronze"].map((name) => [name, new MeshLambertMaterial({ name })]),
);

test.skipIf(!laterBend)(
  "both detail levels keep the short forms low in the frontal silhouette",
  () => {
    // rc89 M042-01. Compare each tip's rise above the rim against that of the tall brush.
    const camera = new PerspectiveCamera(57, 16 / 9);
    camera.position.set(104, 1.84, -34);
    camera.lookAt(99, 1.48, -34);
    camera.updateMatrixWorld();

    function top(matrix: Matrix4, shape: string) {
      const positions = geometry.get(shape)!.getAttribute("position");
      let height = -Infinity;
      const vertex = new Vector3();
      for (let i = 0; i < positions.count; i++) {
        vertex.fromBufferAttribute(positions, i).applyMatrix4(matrix).project(camera);
        height = Math.max(height, vertex.y);
      }
      return height;
    }

    const document = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { createElement: () => ({}) },
    });
    try {
      for (const low of [true, false]) {
        const builder = new Builder({ geometry, materials } as unknown as Library, low);
        openBook(builder);
        const parts = [...builder.items.values()];
        const holder = parts.find(({ shape, mat }) => shape === "column" && mat.name === "bronze")!;
        const rim = holder.matrices[1]!;
        const tips = parts.find(({ shape, mat }) => shape === "bead" && mat.name === "bronze")!;
        const brush = parts.find(({ shape }) => shape === "brushTip");
        expect(tips.matrices).toHaveLength(revisedGround ? 2 : 3);
        expect(brush?.matrices.length).toBe(revisedGround ? 1 : undefined);
        const rimHeight = new Vector3(0, 0.5, 0).applyMatrix4(rim).project(camera).y;
        const high =
          top(brush?.matrices[0] ?? tips.matrices[0]!, brush?.shape ?? "bead") - rimHeight;
        const [pointed, blunt] = tips.matrices.slice(-2).map((tip) => top(tip, "bead") - rimHeight);

        // Frontal photos 1be4d4e2242f and 71d7415104ea give about 0.31 and 0.22.
        expect(pointed! / high).toBeGreaterThan(0.28);
        expect(pointed! / high).toBeLessThan(0.34);
        expect(blunt! / high).toBeGreaterThan(0.18);
        expect(blunt! / high).toBeLessThan(0.25);
      }
    } finally {
      if (document) Object.defineProperty(globalThis, "document", document);
      else Reflect.deleteProperty(globalThis, "document");
    }
  },
);
