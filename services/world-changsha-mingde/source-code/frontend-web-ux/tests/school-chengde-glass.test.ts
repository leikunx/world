import { expect, test } from "bun:test";
import { MeshPhongMaterial, ShaderLib, Vector3 } from "three";
import { Builder, type Library } from "../src/kit";
import { chengdeCasementGlass } from "../src/school-chengde-glass";
import { chengSouth, wall } from "../src/school-plan";
import { teachingWing } from "../src/school-shell";
import { wings } from "../src/site";

const rear = chengSouth.back + wall / 2;

function teachingParts(name: string, low: boolean) {
  const clear = new MeshPhongMaterial({
    name: "glass",
    transparent: true,
    depthWrite: false,
    opacity: 0.22,
  });
  const materials = Object.fromEntries(
    ["plain", "stone", "brick", "gallery", "floor", "glass", "lantern"].map((key, id) => [
      key,
      { name: key, id: -id - 1 },
    ]),
  );
  const b = new Builder({ materials: { ...materials, clear } } as unknown as Library, low);
  teachingWing(b, wings.find((wing) => wing[0] === name)!);
  return { b, clear, batches: [...b.items.values()].filter(({ mat }) => mat.transparent) };
}

test("only the south wall classroom and stair casements get the exterior glass in both profiles", () => {
  for (const low of [true, false]) {
    const { b, clear, batches } = teachingParts("成德楼南翼", low);
    const glass = chengdeCasementGlass(b, chengSouth.x, rear);
    if (glass === "clear") throw Error("Missing 成德楼 south wall glass");
    expect(batches.map(({ mat }) => mat)).toEqual([clear, glass]);
    const south = batches.find(({ mat }) => mat === glass)!;
    expect(south.matrices).toHaveLength(chengSouth.rooms.length * 2 + chengSouth.n - 1);
    for (const matrix of south.matrices) {
      expect(matrix.elements[14]).toBe(rear);
      expect(new Vector3(0, 0, 1).transformDirection(matrix).z).toBe(1);
    }
    expect(south.matrices.filter((m) => m.elements[12] === chengSouth.stair.x)).toHaveLength(
      chengSouth.n - 1,
    );
    const ordinary = batches.find(({ mat }) => mat === clear)!;
    expect(ordinary.matrices.every((m) => m.elements[14]! < rear)).toBeTrue();

    const north = teachingParts("成德楼北翼", low);
    expect(north.batches.map(({ mat }) => mat)).toEqual([north.clear]);
  }
});

test("the exterior shader keeps the original inside optics and dusk uniform", () => {
  const { b, clear } = teachingParts("成德楼南翼", false);
  const glass = chengdeCasementGlass(b, chengSouth.x, rear);
  if (glass === "clear") throw Error("Missing 成德楼 south wall glass");
  expect(glass).not.toBe(clear);
  expect(glass.emissive).toBe(clear.emissive);
  expect(glass.side).toBe(clear.side);
  expect(glass.transparent).toBeTrue();
  expect(glass.depthWrite).toBeFalse();
  expect(glass.opacity).toBe(clear.opacity);
  const [shader, renderer] = [{ ...ShaderLib.phong }, {}] as Parameters<
    MeshPhongMaterial["onBeforeCompile"]
  >;
  clear.onBeforeCompile = () => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "outgoingLight *= 0.5;\n#include <opaque_fragment>",
    );
  };
  expect(glass.customProgramCacheKey()).not.toBe(clear.customProgramCacheKey());
  glass.onBeforeCompile(shader, renderer);
  expect(shader.vertexShader).toContain("vChengdeExterior = max(0.0, objectNormal.z)");
  expect(shader.fragmentShader).toContain("outgoingLight *= 0.5;\n");
  expect(shader.fragmentShader).toContain(
    "outgoingLight = mix(outgoingLight, chengdeReflection, vChengdeExterior)",
  );
  expect(shader.fragmentShader).toContain(
    "diffuseColor.a = mix(diffuseColor.a, 0.88, vChengdeExterior)",
  );
});
