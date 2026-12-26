import { expect, test } from "bun:test";
import { Box3, MeshPhongMaterial, ShaderLib, Vector3, Vector4 } from "three";
import { Builder, type Library } from "../src/kit";
import { galleryGlass } from "../src/school-gallery-shade";
import { clearHeight, levelY, schoolOf, slab, wall } from "../src/school-plan";
import { teachingWing } from "../src/school-shell";
import { wings } from "../src/site";

const bounds = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

function teachingParts(name: string, low: boolean) {
  const clear = new MeshPhongMaterial({ name: "glass", transparent: true, depthWrite: false });
  const materials = Object.fromEntries(
    ["plain", "stone", "gallery", "floor", "lantern", "brick", "glass"].map((key, id) => [
      key,
      { name: key, id: -id - 1 },
    ]),
  );
  const b = new Builder({ materials: { ...materials, clear } } as unknown as Library, low);
  const wing = wings.find((w) => w[0] === name)!;
  teachingWing(b, wing);
  return { b, p: schoolOf(wing), clear };
}

test("only Lecheng's courtyard panes see the gallery tint from outside", () => {
  for (const low of [false, true]) {
    for (const [name, side] of [
      ["乐诚堂北翼", 1],
      ["乐诚堂南翼", -1],
    ] as const) {
      const { b, p, clear } = teachingParts(name, low);
      const panes = [...b.items.values()].filter(
        ({ mat }) => mat !== clear && mat.name === "glass" && mat.transparent,
      );
      expect(panes).toHaveLength(1);
      const batch = panes[0]!;
      const shaded = galleryGlass(b, side);
      if (shaded === "clear") throw Error("Missing courtyard glass material");
      expect(batch.mat).toBe(shaded);
      expect(batch.mat.depthWrite).toBeFalse();
      expect((batch.mat as MeshPhongMaterial).emissive).toBe(clear.emissive);
      expect(batch.matrices).toHaveLength(p.rooms.length * (side > 0 ? 2 : 3));
      const z = side > 0 ? p.back + wall / 2 : p.front - wall / 2;
      for (const m of batch.matrices) {
        expect(m.elements[14]).toBeCloseTo(z);
        expect(new Vector3(0, 0, 1).transformDirection(m).z).toBeCloseTo(side);
      }
      const opposite = side > 0 ? p.front - wall / 2 : p.back + wall / 2;
      const clearPanes = [...b.items.values()].find(({ mat }) => mat === clear)!;
      expect(
        clearPanes.matrices.filter(({ elements }) => {
          const x = elements[12]!;
          return (
            Math.abs(elements[14]! - opposite) < 0.001 &&
            p.rooms.some((room) => x > room.left && x < room.right)
          );
        }),
      ).toHaveLength(p.rooms.length * (side > 0 ? 3 : 2));
    }
    for (const name of ["乐诚堂中翼", "成德楼北翼"]) {
      const { b, clear } = teachingParts(name, low);
      expect(
        [...b.items.values()].filter(({ mat }) => mat.transparent).map(({ mat }) => mat),
      ).toEqual([clear]);
    }
  }
});

test("Lecheng glass shares its program while only the exterior reflection differs by wing", () => {
  const { b, clear } = teachingParts("乐诚堂南翼", false);
  clear.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "outgoingLight *= 0.9;\n#include <opaque_fragment>",
    );
  };
  const north = galleryGlass(b, 1);
  const south = galleryGlass(b, -1);
  if (north === "clear" || south === "clear") throw Error("Missing courtyard glass material");
  expect(north).not.toBe(south);
  expect(galleryGlass(b, -1)).toBe(south);
  expect(south.customProgramCacheKey()).toBe(north.customProgramCacheKey());

  function compile(mat: MeshPhongMaterial) {
    const shader = { ...ShaderLib.phong, uniforms: {} as Record<string, { value: unknown }> };
    mat.onBeforeCompile(
      shader as Parameters<typeof mat.onBeforeCompile>[0],
      {} as Parameters<typeof mat.onBeforeCompile>[1],
    );
    return shader;
  }
  const northShader = compile(north);
  const southShader = compile(south);
  expect(southShader.vertexShader).toBe(northShader.vertexShader);
  expect(southShader.fragmentShader).toBe(northShader.fragmentShader);
  expect(southShader.vertexShader).toContain("vCourtFace = max(0.0, objectNormal.z)");
  expect(southShader.fragmentShader).toContain("outgoingLight *= 0.9;");
  expect(southShader.fragmentShader).toContain("reflectedGallery + emissive * 0.63, vCourtFace");
  expect(southShader.fragmentShader).toContain("mix(diffuseColor.a, galleryOpacity, vCourtFace)");
  expect(northShader.uniforms.galleryReflection?.value).toEqual(
    new Vector4(0.014, 0.017, 0.015, 0.11),
  );
  expect(southShader.uniforms.galleryReflection?.value).toEqual(
    new Vector4(0.006, 0.007, 0.007, 0.04),
  );
  expect(northShader.uniforms.galleryOpacity?.value).toBe(0.8);
  expect(southShader.uniforms.galleryOpacity?.value).toBe(0.91);
});

test("the courtyard eave and each floor edge retain lighter exposed rims", () => {
  for (const [name, side, soffit, beam] of [
    ["乐诚堂北翼", 1, 0x76736e, 0x88847d],
    ["乐诚堂南翼", -1, 0x514e49, 0x625f59],
  ] as const) {
    const { b, p } = teachingParts(name, false);
    const court = side > 0 ? p.rear : p.face;
    const inner = side > 0 ? p.back + wall : p.front - wall;
    const opposite = side > 0 ? (p.face + p.front - wall) / 2 : (p.rear + p.back + wall) / 2;
    const x = p.left + p.pitch * 0.37;
    const parts = [...b.items.values()].flatMap(({ matrices, colors }) =>
      matrices.map((m, i) => ({ box: bounds.clone().applyMatrix4(m), color: colors[i]! })),
    );
    function shade(y: number, z: number, atX = x) {
      const point = new Vector3(atX, y, z);
      const matches = parts.filter(({ box }) => box.containsPoint(point));
      expect(matches).toHaveLength(1);
      return matches[0]!.color.getHex();
    }
    const mid = (court + inner) / 2;
    for (let k = 0; k < p.n; k++) {
      const level = levelY(k);
      expect(shade(level + clearHeight - 0.2, mid, p.left + p.pitch)).toBe(beam);
      if (k === 0) continue;
      const y = level - slab + 0.02;
      expect(shade(y, mid)).toBe(soffit);
      expect(shade(y, court + side * 0.18)).toBe(0xdad7ce);
      expect(shade(y, opposite)).toBe(0xfcf9ef);
    }
    expect(shade(levelY(p.n) - 0.331, mid)).toBe(soffit);
    expect(shade(levelY(p.n) - 0.331, court + side * 0.25)).toBe(0xf3f1e9);
  }
});
