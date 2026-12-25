import { expect, test } from "bun:test";
import * as T from "three";
import { Model, readComponents, Finish, num, tile } from "../../src/kit";
import { plantSchedule } from "../../src/planting";
import { exchange } from "../../src/districts";
import { project, local } from "../../src/survey";
import { westernCampus } from "../../src/west";

const asset = (file: string) =>
  Bun.file(new URL("../../src/assets/" + file, import.meta.url)).arrayBuffer();

test("011 • VT175: the grass verge in front of the palm row has no bank of head-high shrubs", async () => {
  const { plants } = plantSchedule(await asset("planting.bin"));
  const lawn = plants.filter((p) => {
    const [u, v] = project(p.x, p.z);
    return u >= 1065 && u < 1220 && v > 1450 && v < 1492;
  });
  expect(lawn.filter((p) => p.type === "palm").length).toBeGreaterThanOrEqual(3);
  expect(lawn.filter((p) => p.type === "rain").length).toBeGreaterThanOrEqual(2);
  expect(lawn.filter((p) => p.type === "bush" && p.size > 1.5)).toHaveLength(0);
});

test("011 • VT000: the four pavilions have darkened clay on the front pitches and green on the illustrated plan", async () => {
  const model = new Model();
  westernCampus(model);
  const material = new T.MeshBasicMaterial();
  const { root } = model.build(await readComponents(await asset("architecture.glb")), material);
  const other = num(typeof tile === "number" ? tile : tile[0]);
  try {
    for (const wing of [exchange[0]!, ...exchange.slice(2)]) {
      const p = local(wing.front, 0, -3);
      const ray = new T.Raycaster(new T.Vector3(p.x, 32, p.z), new T.Vector3(0, -1, 0));
      const hits = ray.intersectObject(root, true);
      const surface = hits.find(
        (h) =>
          h.instanceId === undefined &&
          h.face &&
          h.object instanceof T.Mesh &&
          h.object.geometry.getAttribute("illustration").getW(h.face.a) === Finish.Tile,
      );
      if (!surface?.face || !(surface.object instanceof T.Mesh))
        throw new Error("missing front pitch");
      const i = surface.face.a,
        geom = surface.object.geometry;
      const day = geom.getAttribute("day"),
        map = geom.getAttribute("illustration");
      expect(day.getX(i)).toBeGreaterThan(day.getY(i));
      expect(day.getX(i)).toBeLessThan(other[0] * 0.8);
      expect(day.getX(i) - day.getZ(i)).toBeLessThan((other[0] - other[2]) * 0.5);
      expect(map.getY(i)).toBeGreaterThan(map.getX(i));
    }
  } finally {
    root.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
    material.dispose();
  }
});
