import { expect, test } from "bun:test";
import * as T from "three";
import { Bark, Lime } from "../src/finishes";
import { Batch } from "../src/mesh";
import { Section } from "../src/sandbox-green";

test("three corner tints stay independent when a section routes trunks into their own batch", () => {
  const b = new Section();
  b.surface = Bark;
  b.tri([0, 0, 0], [1, 0, 0], [0, 1, 0], 0xff0000, 0x00ff00, 0x0000ff);
  b.surface = Lime;
  b.box(2, 0, 3, 1, 1, 1, 0xffffff);
  expect(b.count).toBe(12);
  expect(b.trunks.count).toBe(1);
  const trunk = b.trunks.finish("bark");
  expect(trunk).toBeInstanceOf(T.Mesh);
  expect(trunk.geometry.getAttribute("color").array).toEqual(
    new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
  );
  trunk.geometry.dispose();
  trunk.material.dispose();
});

test("the polygon floor keeps open holes, upward normals and its caller's material", () => {
  const b = new Batch();
  b.patch(
    [
      [0, 0],
      [8, 0],
      [8, 8],
      [0, 8],
      [0, 0],
    ],
    [
      [
        [2, 2],
        [2, 6],
        [6, 6],
        [6, 2],
        [2, 2],
      ],
    ],
    3,
    0xccaacc,
  );
  const material = new T.MeshLambertMaterial();
  const m = b.finish("floor", material);
  expect(m.material).toBe(material);
  expect(b.count).toBe(8);
  const hit = (x: number, z: number) =>
    new T.Raycaster(new T.Vector3(x, 10, z), new T.Vector3(0, -1, 0)).intersectObject(m);
  expect(hit(1, 3)[0]!.point.y).toBe(3);
  expect(hit(1, 3)[0]!.face!.normal.y).toBe(1);
  expect(hit(3.5, 4)).toHaveLength(0);
  m.geometry.dispose();
  material.dispose();
});
