import { expect, test } from "bun:test";
import { engineChunks } from "../engine";

test("dedicated shapes and frontage do not initialize or occupy the main engine graph", () => {
  const chunk = engineChunks();
  let scans = 0;
  const graph = {
    getModuleIds() {
      scans++;
      return [].values();
    },
    getModuleInfo: () => null,
  };
  const engine = (id: string) => chunk("/node_modules/three/src/" + id, graph);
  const local = (id: string) => chunk("/frontend-web-ux/src/" + id, graph);
  expect(local("clock-paving.ts")).toBe("campus-frontage");
  expect(local("shuren-vault.ts")).toBe("shuren-vault");
  expect(engine("loaders/FileLoader.js")).toBe("three-loaders");
  expect(engine("materials/MeshPhysicalMaterial.js")).toBe("three-loaders");
  expect(engine("extras/curves/EllipseCurve.js")).toBe("three-curves");
  expect(engine("extras/core/Interpolations.js")).toBe("three-curves");
  expect(engine("extras/lib/earcut.js")).toBe("three-triangulation");
  expect(engine("geometries/ExtrudeGeometry.js")).toBe("shuren-vault");
  expect(scans).toBe(0);
  expect(engine("objects/Bone.js")).toBeUndefined();
  expect(local("shuren-shell.ts")).toBe("portico");
  expect(chunk("/data/survey/urban-height.json", graph)).toBe("urban-height");
  expect(scans).toBe(1);
});
