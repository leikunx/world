import { expect, test } from "bun:test";
import * as T from "three";
import { Work, hangSigns } from "../src/workshop";

test("plaque backing stays behind the label and travels with the shell", () => {
  const work = new Work();
  const material = new T.MeshLambertMaterial();
  expect(work.build("empty", material).children).toEqual([]);
  const pos: [number, number, number] = [3, 2, 1];
  work.part("bell", pos, 0, 1);
  work.plaque("Gate", pos, Math.PI / 2, 2, 1);
  const group = work.build("gate", material);
  const shell = group.children[0];
  if (!(shell instanceof T.Mesh)) throw new Error("Expected the plaque backing");
  expect(shell.name).toBe("gate-shell");
  expect(shell.material).toBe(material);
  shell.geometry.computeBoundingBox();
  const box = shell.geometry.boundingBox;
  const centre = box.getCenter(new T.Vector3());
  const size = box.getSize(new T.Vector3());
  expect(centre.x).toBeCloseTo(3.055, 5);
  expect(centre.z).toBeCloseTo(1, 5);
  expect(size.x).toBeCloseTo(0.094, 5);
  expect(size.y).toBeCloseTo(1.06, 5);
  expect(size.z).toBeCloseTo(2.062, 5);
  expect(group.userData.fixtures.signs).toBe(work.signs);
  expect(group.userData.fixtures.mounts).toBe(work.mounts);
  expect(work.signs[0]?.p).toBe(pos);
  expect(work.mounts[0]).toEqual({
    part: "bell",
    p: pos,
    angle: 0,
    color: 1,
    size: 1,
    flip: false,
  });
  shell.geometry.dispose();
  material.dispose();
});

test("horizontal and vertical boards keep separate lettering and emission", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  const letters: string[] = [];
  const ctx = {
    fillText(s: string) {
      letters.push(s);
    },
    fillRect() {},
    strokeRect() {},
  };
  const doc = { createElement: () => ({ getContext: () => ctx }) };
  const material = new T.MeshLambertMaterial();
  try {
    Object.defineProperty(globalThis, "document", { value: doc, configurable: true });
    const w = new Work();
    for (const width of [2, 0.5, 2]) w.plaque("AB", [0, 0, 1], 1, width, 1);
    const g = w.build("board", material);
    hangSigns(g);
    hangSigns(g);
    expect(g.children).toHaveLength(4);
    const [, a, b, c] = g.children;
    if (!(a instanceof T.Mesh && b instanceof T.Mesh && c instanceof T.Mesh))
      throw new Error("Missing boards");
    expect(a.material).toBe(c.material);
    expect(a.material).not.toBe(b.material);
    expect(a.material.map).toBe(a.material.emissiveMap);
    expect(a.material.emissive.getHex()).toBe(0x645746);
    expect([a.material.map.image.width, a.material.map.image.height]).toEqual([320, 160]);
    expect([b.material.map.image.width, b.material.map.image.height]).toEqual([160, 320]);
    expect(letters).toEqual(["A", "B", "A", "B"]);
    expect(a.rotation.y).toBe(-1);
    expect(a.receiveShadow).toBe(true);
    for (const child of g.children) if (child instanceof T.Mesh) child.geometry.dispose();
  } finally {
    material.dispose();
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
