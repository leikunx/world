import { expect, test } from "bun:test";
import { engineChunks } from "../engine";

test("keep the large roof out of the plaza and separate walking from the white preview", () => {
  const select = engineChunks();
  let scans = 0;
  const graph = {
    getModuleIds: () => {
      scans++;
      return [].values();
    },
    getModuleInfo: () => null,
  };
  const local = (file: string) => select("/frontend-web-ux/src/" + file, graph);
  expect(select("/data/survey/landmarks/wing.json", graph)).toBe("suzhou-centre-wing");
  expect(select("/data/survey/landmarks/plaza.json", graph)).toBe("suzhou-centre");
  expect(select("/data/survey/museum-parts.json", graph)).toBe("museum-shell");
  expect(local("museum-shell.ts")).toBe("museum-shell");
  expect(local("walking.ts")).toBe("foliage");
  expect(local("roofs.ts")).toBe("townhouses");
  expect(local("BufferGeometryUtils.js")).toBe("geometry-reader");
  expect(local("GLTFLoader.js")).toBe("geometry-reader");
  expect(local("white.ts")).toBeUndefined();
  expect(select("/other/roofs.ts", graph)).toBeUndefined();
  const shared = (file: string) =>
    select("/node_modules/@libraries/city-runtime/src/" + file, graph);
  expect(local("mesh.ts")).toBeUndefined();
  expect(shared("mesh.ts")).toBeUndefined();
  expect(select("/services-libraries/city-runtime/src/mesh.ts", graph)).toBeUndefined();
  expect(select("/other/mesh.ts", graph)).toBeUndefined();
  expect(shared("planar.ts")).toBeUndefined();
  expect(shared("grain.ts")).toBeUndefined();
  expect(shared("foliage.ts")).toBe("foliage");
  expect(select("/services-libraries/city-runtime/src/foliage.ts", graph)).toBe(
    local("foliage.ts"),
  );
  expect(select("/other/foliage.ts", graph)).toBeUndefined();
  expect(shared("workshop.ts")).toBe(local("workshop.ts"));
  expect(select("/services-libraries/city-runtime/src/workshop.ts", graph)).toBe("foliage");
  expect(select("/other/workshop.ts", graph)).toBeUndefined();
  expect(scans).toBe(1);
});
