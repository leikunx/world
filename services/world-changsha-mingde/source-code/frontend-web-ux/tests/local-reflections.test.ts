import { expect, test } from "bun:test";
import { MeshPhongMaterial, Scene, ShaderLib, Vector3, Vector4 } from "three";
import { artSquare } from "../src/arts-square";
import { squarePaving } from "../src/arts-square-plan";
import { diningInterior } from "../src/dining-interior";
import { diningRooms } from "../src/dining-plan";
import { revisedGround } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { surfaces } from "../src/materials";

function palette() {
  // Only constructing the real materials needs canvas. The tests inspect
  // the same instancing geometry and shader hooks used by the game.
  const noop = () => {};
  const gradient = { addColorStop: noop };
  const context = new Proxy(
    { createLinearGradient: () => gradient, createRadialGradient: () => gradient },
    { get: (target, key) => Reflect.get(target, key) ?? noop },
  );
  const globalDescriptors = {
    document: Object.getOwnPropertyDescriptor(globalThis, "document"),
    Path2D: Object.getOwnPropertyDescriptor(globalThis, "Path2D"),
  };
  class BrushPath {
    moveTo = noop;
    bezierCurveTo = noop;
    quadraticCurveTo = noop;
  }
  Object.defineProperty(globalThis, "Path2D", { configurable: true, value: BrushPath });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext: () => context }) },
  });
  try {
    return surfaces();
  } finally {
    for (const [name, descriptor] of Object.entries(globalDescriptors)) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
}

function shaderOf(material: MeshPhongMaterial) {
  const shader = { ...ShaderLib.phong, uniforms: {} as Record<string, { value: unknown }> };
  material.onBeforeCompile(
    shader as Parameters<typeof material.onBeforeCompile>[0],
    {} as Parameters<typeof material.onBeforeCompile>[1],
  );
  return shader;
}

test("the arts frontage stays one transparent batch with the original opacity at dusk and in daylight", () => {
  const materials = palette();
  for (const low of [true, false]) {
    const b = new Builder({ materials } as unknown as Library, low);
    artSquare(b, () => "plain");
    const panes = [...b.items.values()].filter(({ mat }) => mat.transparent);
    expect(panes).toHaveLength(1);
    const { mat, matrices } = panes[0]!;
    expect(matrices).toHaveLength(23);
    expect(mat.opacity).toBe(materials.foyerPane.opacity);
    expect(mat.depthWrite).toBeFalse();
    if (!(mat instanceof MeshPhongMaterial)) throw Error("Missing foyer glass");
    if (!revisedGround) {
      expect(mat).toBe(materials.foyerPane);
      continue;
    }
    expect(mat).not.toBe(materials.foyerPane);
    expect(mat.map).toBe(materials.foyerPane.map);
    const shader = shaderOf(mat);
    const original = shaderOf(materials.foyerPane);
    expect(shader.fragmentShader.match(/diffuseColor\.a = [^;]+;/g)).toEqual(
      original.fragmentShader.match(/diffuseColor\.a = [^;]+;/g),
    );
    expect(shader.uniforms.artsPaving?.value).toEqual(
      new Vector4(squarePaving.x, squarePaving.z, squarePaving.width / 2, squarePaving.depth / 2),
    );
    expect(shader.uniforms.artsTreeCount?.value).toBe(0);
    expect(shader.uniforms.artsAtlasReady?.value).toBe(0);
    expect(shader.uniforms.artsAtlas?.value).toBeNull();
    const scene = new Scene();
    const args = [undefined, scene] as unknown as Parameters<typeof mat.onBeforeRender>;
    for (const dusk of [true, false]) {
      scene.userData.dusk = dusk;
      mat.onBeforeRender(...args);
      expect(shader.uniforms.artsDaylight?.value).toBe(dusk ? 0 : 1);
    }
  }
});

test("the steel reflection uses the student counter's actual light and repeating dividers", () => {
  const materials = palette();
  for (const low of [true, false]) {
    const b = new Builder({ materials } as unknown as Library, low);
    diningInterior(b);
    const batches = [...b.items.values()];
    const steel = batches.filter(({ mat }) => mat.name === "brushed steel");
    expect(steel).toHaveLength(1);
    const { mat, matrices } = steel[0]!;
    if (!(mat instanceof MeshPhongMaterial)) throw Error("Missing steel material");
    const measures = (m: (typeof matrices)[number]) => ({
      at: new Vector3().setFromMatrixPosition(m),
      size: new Vector3().setFromMatrixScale(m),
    });
    const counter = measures(matrices[0]!);
    const { uniforms } = shaderOf(mat);
    if (!revisedGround) {
      expect(uniforms.steelCounter).toBeUndefined();
      continue;
    }
    const rect = uniforms.steelCounter?.value as Vector4;
    const lamp = uniforms.steelLight?.value as Vector3;
    const bay = uniforms.steelBay?.value as Vector4;
    expect(rect.x).toBeCloseTo(counter.at.x);
    expect(rect.y * 2).toBeCloseTo(counter.size.x);
    expect(rect.z).toBeCloseTo(counter.at.y + counter.size.y / 2);
    const lights = batches.find(({ mat, shape }) => mat.name === "lantern" && shape === "block");
    const reflected = lights?.matrices.map(measures).find(({ size }) => size.x > 26);
    expect(reflected?.at.z).toBeCloseTo(lamp.y);
    expect(reflected?.size.z).toBeCloseTo(lamp.z * 2);
    expect(reflected!.at.y - reflected!.size.y / 2).toBeCloseTo(lamp.x);
    const dividers = batches
      .find(({ mat, shape }) => mat.name === "plain" && shape === "block")!
      .matrices.map(measures)
      .filter(
        ({ at, size }) =>
          Math.abs(at.z - bay.x) < 1e-6 && Math.abs(size.y - (bay.w - bay.z)) < 1e-6,
      )
      .sort((a, b) => a.at.x - b.at.x);
    expect(dividers).toHaveLength(diningRooms[0].stations + 1);
    for (const [i, { at, size }] of dividers.entries()) {
      expect(at.x).toBeCloseTo(rect.x - rect.y + bay.y * i);
      expect(at.y - size.y / 2).toBeCloseTo(bay.z);
      expect(size.x / 2).toBeCloseTo(uniforms.steelDividerHalf?.value as number);
    }
  }
});
