import { expect, test } from "bun:test";
import { MeshBasicMaterial, MeshStandardMaterial, ShaderLib, Vector3, Vector4 } from "three";
import { forecourtSeal } from "../src/forecourt-paving";
import { grounds } from "../src/grounds";
import { Builder, type Library } from "../src/kit";
import { pavements } from "../src/pavement";

test("both device tiers draw a continuous inlay on the original square slab", () => {
  const paving = pavements();
  const plain = new MeshBasicMaterial();
  const lib = {
    materials: { ...paving, plain, grass: plain, shadow: plain },
  } as unknown as Library;
  for (const low of [true, false]) {
    const b = new Builder(lib, low);
    grounds(b);
    const custom = [...b.items.values()].filter(
      ({ mat }) => mat.name === "paving" && mat !== paving.paving,
    );
    expect(custom).toHaveLength(1);
    const { mat, matrices, colors } = custom[0]!;
    expect(mat).toBeInstanceOf(MeshStandardMaterial);
    if (!(mat instanceof MeshStandardMaterial)) throw Error("Missing inlay material");
    expect(mat.map).toBe(paving.paving.map);
    expect(mat.customProgramCacheKey()).not.toBe(paving.paving.customProgramCacheKey());
    expect(matrices).toHaveLength(1);
    const scale = new Vector3().setFromMatrixScale(matrices[0]!);
    const centre = new Vector3().setFromMatrixPosition(matrices[0]!);
    expect([centre.x, centre.z]).toEqual([forecourtSeal.x, forecourtSeal.z]);
    expect([scale.x, scale.z]).toEqual([12, 12]);
    expect(centre.y + scale.y / 2).toBeCloseTo(0.143, 6);
    expect(colors[0]!.getHex()).toBe(forecourtSeal.tint);

    const shader = { ...ShaderLib.standard, uniforms: {} as Record<string, { value: unknown }> };
    mat.onBeforeCompile(
      shader as Parameters<typeof mat.onBeforeCompile>[0],
      {} as Parameters<typeof mat.onBeforeCompile>[1],
    );
    expect(shader.uniforms.forecourtInlay?.value).toEqual(
      new Vector4(forecourtSeal.x, forecourtSeal.z, 3.66, 4.55),
    );
    expect(shader.fragmentShader).toContain("distance(pos, forecourtInlay.xy)");
    expect(shader.fragmentShader).toContain("fwidth(radius)");
    expect(shader.fragmentShader).toContain("fwidth(pos)");
  }
});
