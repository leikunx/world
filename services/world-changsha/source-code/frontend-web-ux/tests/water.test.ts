import { expect, test } from "bun:test";
import * as T from "three";
import { riverLevel } from "../src/geography";
import { sunVector } from "../src/light";
import { ripples } from "../src/water";

test("the river keeps rippling between mobile captures and reuses one projection", () => {
  const camera = new T.PerspectiveCamera(65, 1.5, 0.08, 700);
  camera.position.set(0, 2, 8);
  camera.lookAt(0, riverLevel, 0);
  const scene = new T.Scene(),
    noise = new T.Texture(),
    original = new T.MeshBasicMaterial();
  const surface = new T.Mesh(new T.PlaneGeometry(), original as T.Material);
  const targets = new Set<T.WebGLRenderTarget>();
  let active: T.WebGLRenderTarget | null = null;
  let draws = 0;
  const renderer = {
    xr: { enabled: false },
    shadowMap: { autoUpdate: false },
    autoClear: true,
    getRenderTarget: () => active,
    setRenderTarget: (t: T.WebGLRenderTarget | null) => {
      active = t;
    },
    state: { buffers: { depth: { setMask() {} } } },
    render(_: T.Scene, reflected: T.Camera) {
      draws++;
      expect(surface.visible).toBe(false);
      expect(reflected.position.y).toBeCloseTo(2 * riverLevel - camera.position.y, 9);
      targets.add(active!);
    },
  } as unknown as T.WebGLRenderer;
  scene.add(surface);
  const reflect = ripples(renderer, scene, camera, noise, true);
  try {
    reflect(surface, 0, true);
    const material = surface.material as T.ShaderMaterial;
    const { reflected, projection, sun, t } = material.uniforms;
    const matrix = projection!.value as T.Matrix4;
    const initial = matrix.clone();
    expect(material.side).toBe(T.DoubleSide);
    expect(material.uniforms.noise!.value).toBe(noise);
    expect(sun!.value).toBe(sunVector);
    expect(material.fragmentShader.match(/wave\(vec2\(/g)).toHaveLength(7);
    reflect(surface, 0.83, false);
    expect(draws).toBe(1);
    expect(t!.value).toBe(0.83);
    reflect(surface, 0.84, false);
    expect(draws).toBe(2);
    camera.position.x += 0.01;
    reflect(surface, 0.87, false);
    expect(draws).toBe(2);
    expect(matrix.equals(initial)).toBe(true);
    reflect(surface, 0.88, true);
    expect(draws).toBe(3);
    expect(matrix.equals(initial)).toBe(false);
    expect(matrix.elements.every(Number.isFinite)).toBe(true);
    expect(surface.visible).toBe(true);
    expect(surface.material).toBe(material);
    expect(projection!.value).toBe(matrix);
    expect(active).toBeNull();
    expect(targets.size).toBe(1);
    for (const target of targets) {
      expect([target.width, target.height, target.samples]).toEqual([400, 308, 0]);
      expect(reflected!.value).toBe(target.texture);
    }
  } finally {
    for (const target of targets) target.dispose();
    surface.geometry.dispose();
    if (surface.material !== original) surface.material.dispose();
    original.dispose();
    noise.dispose();
  }
});
