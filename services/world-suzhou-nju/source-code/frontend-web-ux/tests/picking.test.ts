import { test, expect } from "bun:test";
import { gunzipSync } from "node:zlib";
import * as T from "three";
import { packMeshes } from "../../development-automation/mesh-pack";
import { geometry } from "../geometry";
import { buildingAt, pickCampus } from "../picking";
import ranges from "../../../data/building-faces.json";
import manifest from "../../../models/geometry.json";
import { options } from "../places";

const material = new T.MeshBasicMaterial({ side: T.DoubleSide });

// Exercise the same double-sided static surfaces as the two map modes.
// Standard raycasting stays the reference for point selection.
function compare(model: T.Group, ray: T.Raycaster) {
  const visible = model.children.filter((m) => m.visible && !m.userData.visualProxy);
  const source = ray.intersectObjects(visible, false)[0];
  const selected = pickCampus(ray.ray, model);
  if (source) {
    expect(selected).toBeDefined();
    expect(selected!.point.distanceTo(source.point)).toBeLessThan(1e-8);
    expect(selected!.mesh).toBe(source.object.name);
    expect(selected!.faceIndex).toBe(source.faceIndex);
  } else expect(selected).toBeUndefined();
  return selected?.point;
}

test("map taps preserve depth, both sides, incomplete groups and current visibility", () => {
  const model = new T.Group();
  const sheet = (y: number) => {
    const g = new T.BufferGeometry();
    const points = [-1, y, -1, 1, y, -1, 0, y, 1, 10, y, 10, 11, y, 10, 11, y, 11];
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    // Place the only hit in a partial group after 64 off-axis triangles.
    g.setIndex([...Array.from({ length: 64 }, () => [3, 4, 5]).flat(), 0, 1, 2]);
    g.computeBoundingBox();
    const mesh = new T.Mesh(g, material);
    model.add(mesh);
    return mesh;
  };
  sheet(0);
  const facade = sheet(4);
  sheet(6).userData.visualProxy = true;
  const down = new T.Raycaster(new T.Vector3(0, 12, 0), new T.Vector3(0, -1, 0));
  expect(compare(model, down)?.y).toBe(4);
  facade.visible = false;
  expect(compare(model, down)?.y).toBe(0);
  facade.visible = true;
  expect(compare(model, down)?.y).toBe(4);
  const up = new T.Raycaster(new T.Vector3(0, 1, 0), new T.Vector3(0, 1, 0));
  expect(compare(model, up)?.y).toBe(4);
  up.ray.origin.x = 3;
  expect(compare(model, up)).toBeUndefined();
  model.remove(facade);
  expect(compare(model, down)?.y).toBe(0);
});

test("NJU landmark and ground taps match Three.js across viewpoints and mesh changes", async () => {
  const model = new T.Group();
  const eye = new T.Vector3(-134, 170, 93);
  const ray = new T.Raycaster();
  let hits = 0;
  for (const file of ["ground-12", "block-12", "detail-34"]) {
    const bytes = await Bun.file(
      new URL("../../../models/" + file + ".bin", import.meta.url),
    ).arrayBuffer();
    const mesh = geometry(packMeshes(gunzipSync(bytes)).slice().buffer);
    const piece = new T.Mesh(mesh, material);
    piece.name = file + ".bin";
    model.add(piece);
    // At the lake on a portrait viewport two coincident triangles in
    // block 12 share a hit. Keep the same face even when distances round.
    if (file === "block-12") {
      ray.set(
        new T.Vector3(-11.466666666666683, 175.17833333333334, 639.5999999999999),
        new T.Vector3(-0.3735607316789329, -0.327282389363754, -0.8679508150580035),
      );
      expect(compare(new T.Group().add(piece.clone()), ray)).toBeDefined();
    }
    const target = mesh.boundingBox!.getCenter(new T.Vector3());
    for (const offset of [
      [0, 0, 0],
      [78, 0, 50],
      [-53, 0, 92],
      [0, -75, -97],
    ]) {
      const origin = eye.clone().add(new T.Vector3().fromArray(offset));
      ray.set(origin, target.clone().sub(origin).normalize());
      if (compare(model, ray)) hits++;
    }
  }
  expect(hits).toBeGreaterThan(4);
});

test("building runs cover valid faces without taking over shared sites or ground", () => {
  const codes = new Set<string>();
  for (const [file, runs] of Object.entries(ranges)) {
    const stream = manifest.resources.find((entry) => entry.name + ".bin" === file)!;
    let previous = 0;
    for (const { first, end, code } of runs) {
      expect(first).toBeGreaterThanOrEqual(previous);
      expect(end).toBeGreaterThan(first);
      expect(end).toBeLessThanOrEqual(stream.triangles);
      expect(buildingAt(file, first)).toBe(code);
      expect(buildingAt(file, end - 1)).toBe(code);
      expect(options.some((p) => p.key === code)).toBe(true);
      previous = end;
      codes.add(code);
    }
    expect(buildingAt(file, stream.triangles)).toBeUndefined();
  }
  expect(codes.size).toBe(36);
  expect(codes.has("04")).toBe(true);
  expect(codes.has("21")).toBe(false);
  expect(buildingAt("ground-12.bin", 0)).toBeUndefined();
});
