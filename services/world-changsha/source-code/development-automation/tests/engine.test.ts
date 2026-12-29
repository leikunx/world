import { expect, test } from "bun:test";
import { engineChunks } from "../engine";

test("park data, the island and the riverside keep independent groups", () => {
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
  expect(local("park-paths.ts")).toBe("park");
  expect(select("/data/survey/park.json", graph)).toBe("park");
  expect(local("park.ts")).toBe("jiangge");
  expect(local("island-plan.ts")).toBe("island");
  expect(local("bridge-plan.ts")).toBe("terrain");
  expect(local("foliage.ts")).toBe("workshop");
  expect(local("BufferGeometryUtils.js")).toBe("geometry-reader");
  expect(local("GLTFLoader.js")).toBe("geometry-reader");
  expect(local("atlas.ts")).toBeUndefined();
  expect(select("/other/park.ts", graph)).toBeUndefined();
  const shared = (file: string) =>
    select("/node_modules/@libraries/city-runtime/src/" + file, graph);
  expect(shared("mesh.ts")).toBe("terrain");
  expect(shared("planar.ts")).toBeUndefined();
  expect(shared("grain.ts")).toBe("terrain");
  expect(shared("foliage.ts")).toBe("workshop");
  expect(select("/services-libraries/city-runtime/src/foliage.ts", graph)).toBe(
    local("foliage.ts"),
  );
  expect(select("/other/foliage.ts", graph)).toBeUndefined();
  expect(shared("workshop.ts")).toBe(local("workshop.ts"));
  expect(select("/services-libraries/city-runtime/src/workshop.ts", graph)).toBe("workshop");
  expect(select("/other/workshop.ts", graph)).toBeUndefined();
  expect(scans).toBe(1);
});
