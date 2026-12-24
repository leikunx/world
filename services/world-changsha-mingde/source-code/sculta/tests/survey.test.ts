import { expect, test } from "bun:test";
import { NodeIO } from "@gltf-transform/core";
import {
  DoubleSide,
  FrontSide,
  BufferAttribute,
  BufferGeometry,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Vector3,
} from "three";
import original from "../../../data/survey/osm-ways.json";
import projected from "../../../data/survey/grounds.json";
import { target } from "../compile";
import { line, theta, type Point } from "../../frontend-web-ux/src/site";

const [originX, originY] = projected.origin as [number, number];
function project([lon, lat]: number[]): Point {
  return [98240 * (lon! - originX), 110820 * (originY - lat!)];
}

test("55 OSM ways retain their original vertex order, rounded to a centimetre", () => {
  const ids = Object.keys(original.ways) as (keyof typeof original.ways)[];
  expect(ids).toHaveLength(55);
  expect(Object.keys(projected.ways)).toEqual(ids);
  expect(projected.attribution).toBe(original.attribution);
  expect(projected.timestamp).toBe(original.retrieved);
  let count = 0,
    error = 0;
  for (const id of ids) {
    const { coordinates, tags } = original.ways[id];
    const local = projected.ways[id];
    expect(local.name).toBe("name" in tags ? tags.name : "");
    expect(local.p.length).toBe(coordinates.length);
    coordinates.forEach((ll, i) => {
      const [u, v] = project(ll),
        [x, z] = local.p[i]!;
      error = Math.max(error, Math.abs(x! - u), Math.abs(z! - v));
      count++;
    });
  }
  expect(count).toBe(417);
  expect(error).toBeLessThanOrEqual(0.00501);
});

test("independent field length agrees with a geodesic check and the site rotation preserves both gates", () => {
  const radians = Math.PI / 180;
  const distance = ([lon, lat]: number[], [lon2, lat2]: number[]) => {
    const h =
      Math.sin(((lat2! - lat!) * radians) / 2) ** 2 +
      Math.cos(lat! * radians) *
        Math.cos(lat2! * radians) *
        Math.sin(((lon2! - lon!) * radians) / 2) ** 2;
    return 12742017.6 * Math.asin(Math.sqrt(h));
  };
  const raw = original.ways["470178179"].coordinates;
  const field = line(470178179);
  for (const i of [0, 1]) {
    const [x, z] = field[i]!,
      [u, v] = field[i + 1]!;
    expect(Math.abs(distance(raw[i]!, raw[i + 1]!) - Math.hypot(x - u, z - v))).toBeLessThan(0.45);
  }
  for (const id of ["470178196", "470178198"] as const) {
    const [x, z] = line(Number(id))[1]!;
    const [u, v] = project(original.ways[id].coordinates[1]!);
    const c = Math.cos(theta),
      s = Math.sin(theta);
    expect(Math.hypot(c * x - s * z - u, s * x + c * z - v)).toBeLessThan(0.008);
  }
});

// Exercise the exported geometry rather than the collision table.
async function model(name: "architecture" | "mingde", id: string) {
  const doc = await new NodeIO().read(target(name));
  const primitive = doc
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === id)!
    .getMesh()!
    .listPrimitives()[0]!;
  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new BufferAttribute(Float32Array.from(primitive.getAttribute("POSITION")!.getArray()!), 3),
  );
  const index = primitive.getIndices();
  if (index) geo.setIndex(new BufferAttribute(Uint32Array.from(index.getArray()!), 1));
  geo.computeBoundingBox();
  return new Mesh(geo, new MeshBasicMaterial({ side: FrontSide }));
}

test("a ray hits the school roof but the two teaching courtyards remain open", async () => {
  const mesh = await model("mingde", "w470178164");
  const roof = (x: number, z: number) => {
    const c = Math.cos(theta),
      s = Math.sin(theta);
    const origin = new Vector3(c * x - s * z, 82, s * x + c * z);
    return new Raycaster(origin, new Vector3(0, -1, 0)).intersectObject(mesh)[0]?.point.y;
  };
  expect(roof(34, -75)).toBeCloseTo(19);
  expect(roof(38, -33)).toBeCloseTo(19);
  expect(roof(38, -54)).toBeUndefined();
  expect(roof(38, -14)).toBeUndefined();
});
test("the actual Sculta vault has clear sightlines through both sides and solid jambs", async () => {
  const mesh = await model("architecture", "arch");
  mesh.geometry.center();
  for (const side of [FrontSide, DoubleSide]) {
    mesh.material.side = side;
    for (const sign of [-1, 1]) {
      const hit = (x: number, y: number) =>
        new Raycaster(new Vector3(x, y, 2 * sign), new Vector3(0, 0, -sign)).intersectObject(mesh)
          .length > 0;
      expect(hit(0, -0.32)).toBeFalse();
      expect(hit(0.19, -0.31)).toBeFalse();
      expect(hit(0.455, -0.32)).toBeTrue();
      expect(hit(0, 0.445)).toBeTrue();
    }
  }
});
