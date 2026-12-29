import { expect, test } from "bun:test";
import { chunks } from "../chunks";

test("optional geometry stays out of the engine scan until a core source is included", () => {
  const root = "/node_modules/three/src/";
  const skipped = [
    "extras/curves/EllipseCurve.js",
    "extras/core/Curve.js",
    "extras/core/Interpolations.js",
    "geometries/TubeGeometry.js",
    "geometries/TorusGeometry.js",
    "geometries/CylinderGeometry.js",
    "extras/ShapeUtils.js",
    "extras/Earcut.js",
    "extras/lib/earcut.js",
  ].map((id) => root + id);
  let scans = 0;
  const graph = {
    getModuleIds() {
      scans++;
      return skipped.values();
    },
    getModuleInfo() {
      throw Error("Unexpected optional geometry lookup");
    },
  };
  const chunk = chunks();
  for (const id of skipped) expect(chunk(id, graph)).toBeUndefined();
  expect(scans).toBe(skipped.length);
  expect(chunk("/examples/BufferGeometryUtils.js", graph)).toBe("gltf");
  const local = (id: string) => chunk("/frontend-web-ux/src/" + id, graph);
  expect(local("player.ts")).toBe("movement");
  expect(local("navigation.ts")).toBe("survey");
  expect(local("kit.ts")).toBe("architecture");
  expect(local("sports.ts")).toBe("facilities");
  expect(local("paving.ts")).toBe("paving");
  expect(local("trees.ts")).toBe("landscape");
  expect(local("shelter.ts")).toBe("reflections");
});
