import { test, expect } from "bun:test";
import { Mesh, MeshBasicMaterial } from "three";
import { campusModel } from "../../src/campus-model";
import { readComponents } from "../../src/kit";
import { layout, decode } from "../../src/cladding";

test("the high-zoom sandbox survey decodes against the visible campus geometry", async () => {
  const assets = (name: string) =>
    Bun.file(new URL("../../src/assets/" + name, import.meta.url)).arrayBuffer();
  const kit = await readComponents(await assets("architecture.glb"));
  const buffer = await assets("cladding.bin");
  const material = new MeshBasicMaterial();
  const { root } = campusModel().build(kit, material);
  try {
    const signature = layout(root);
    const header = new DataView(buffer);
    expect({ count: header.getUint32(4, true), signature: header.getUint32(8, true) }).toEqual(
      signature,
    );
    const result = decode(buffer, signature);
    expect(result.image.width * result.image.height).toBeGreaterThanOrEqual(signature.count);
    result.dispose();
  } finally {
    root.traverse((m) => {
      if (m instanceof Mesh) m.geometry.dispose();
    });
    material.dispose();
  }
}, 45000);
