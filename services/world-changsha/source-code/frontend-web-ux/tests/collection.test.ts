import { expect, mock, spyOn, test } from "bun:test";
import * as T from "three";
import { resources } from "@libraries/city-runtime/resources";
import { compile } from "../../sculta/compile";
import { Work } from "../src/workshop";

test("pavilion trim groups repeated pieces without changing mount order or axes", async () => {
  const { bytes } = await compile();
  // The production manifest is virtual. Supply its one requested asset from memory.
  const pavilion: [string, number][] = [["/pavilion.glb", bytes.byteLength]];
  mock.module("virtual:changsha-models", () => ({ default: { pavilion } }));
  const read = spyOn(resources, "read").mockResolvedValue(new Uint8Array(bytes).buffer);
  try {
    const { carver } = await import("../src/collection");
    const dress = await carver();
    expect(read).toHaveBeenCalledWith(pavilion, false);
    const work = new Work();
    work.part("shaft", [1, 2, 3], 0, 0x3970cc);
    work.part("bell", [0, 1, 2], 1, 0xffbb00);
    work.part("shaft", [-4, 5, 6], Math.PI / 2, 0x55aa33, 2, true);
    const group = new T.Group();
    dress(group);
    expect(group.userData.trim).toBeUndefined();
    group.userData.fixtures = { mounts: work.mounts, signs: work.signs };
    dress(group);
    dress(group);
    expect(group.children.map((item) => item.name)).toEqual(["sculta-shaft", "sculta-bell"]);
    const [shafts, bell] = group.children;
    if (!(shafts instanceof T.InstancedMesh && bell instanceof T.InstancedMesh))
      throw new Error("Expected two instanced parts");
    expect(shafts.count).toBe(2);
    expect(bell.count).toBe(1);
    expect(shafts.material).toBe(bell.material);
    expect(shafts.castShadow && shafts.receiveShadow).toBe(true);
    expect(shafts.boundingSphere?.radius ?? 0).toBeGreaterThan(3);
    const color = new T.Color();
    shafts.getColorAt(0, color);
    expect(color.getHex()).toBe(0x3970cc);
    shafts.getColorAt(1, color);
    expect(color.getHex()).toBe(0x55aa33);
    const matrix = new T.Matrix4();
    shafts.getMatrixAt(1, matrix);
    const point = new T.Vector3(1, 2, 3).applyMatrix4(matrix);
    expect(point.x).toBeCloseTo(2);
    expect(point.y).toBeCloseTo(1);
    expect(point.z).toBeCloseTo(8);
    shafts.dispose();
    bell.dispose();
  } finally {
    read.mockRestore();
  }
});
