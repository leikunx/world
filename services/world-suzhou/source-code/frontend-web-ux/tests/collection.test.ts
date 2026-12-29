import { expect, test } from "bun:test";
import * as T from "three";
import { compile } from "../../sculta/compile";
import { carver } from "../src/collection";
import { Work } from "../src/workshop";

test("the lantern kit keeps its glow on silk and shares geometry across buildings", async () => {
  const { bytes } = await compile();
  const dress = await carver(new Uint8Array(bytes).buffer);
  const stone = new T.MeshLambertMaterial();
  function lantern(x: number) {
    const work = new Work();
    work.lantern([x, 6, -2], 0.75);
    const group = work.build("porch", stone);
    dress(group);
    dress(group);
    expect(group.children.map((m) => m.name)).toEqual([
      "porch-shell",
      "sculta-silk",
      "sculta-brass",
    ]);
    const [shell, silk, brass] = group.children;
    if (
      !(
        shell instanceof T.Mesh &&
        silk instanceof T.InstancedMesh &&
        brass instanceof T.InstancedMesh
      )
    )
      throw new Error("Expected a shell and two instanced parts");
    return { shell, silk, brass };
  }
  const { shell, silk, brass } = lantern(1);
  const other = lantern(8);
  expect(silk.material.emissive.getHex()).toBe(0xb5290e);
  expect(silk.material.emissiveIntensity).toBe(0.58);
  expect(brass.material.emissive.getHex()).toBe(0);
  expect(other.silk.geometry).toBe(silk.geometry);
  expect(other.brass.geometry).toBe(brass.geometry);
  expect(other.silk).not.toBe(silk);
  expect(brass.count).toBe(2);
  const matrix = new T.Matrix4();
  brass.getMatrixAt(1, matrix);
  expect(matrix.elements[5]).toBeCloseTo(-0.75);
  expect(matrix.elements[13]).toBeCloseTo(6 - 0.205 * 0.75);
  shell.geometry.dispose();
  other.shell.geometry.dispose();
  for (const mesh of [silk, brass, other.silk, other.brass]) mesh.dispose();
  stone.dispose();
});
