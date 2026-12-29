import { expect, test } from "bun:test";
import * as T from "three";
import { contact } from "../src/contact";
import { Display, Earth, skyLightGLSL, surfaces, TowerGlass } from "../src/finishes";

test("the glass wall shares live sky uniforms with the scene and keeps its own contact map", () => {
  const a = contact();
  const b = contact();
  const sky = {
    evening: { value: 0 },
    paper: { value: new T.Texture() },
    mist: { value: new T.Color() },
    sun: { value: new T.Vector3() },
  };
  const wall = surfaces(sky, a);
  const other = surfaces(sky, b);
  function program(material: T.MeshLambertMaterial) {
    const shader = {
      uniforms: {},
      vertexShader: T.ShaderLib.lambert.vertexShader,
      fragmentShader: T.ShaderLib.lambert.fragmentShader,
    } as Parameters<typeof material.onBeforeCompile>[0];
    material.onBeforeCompile(shader, {} as T.WebGLRenderer);
    return shader;
  }
  try {
    const one = program(wall);
    const two = program(other);
    expect(wall.customProgramCacheKey()).toBe(other.customProgramCacheKey());
    expect(one.fragmentShader).toBe(two.fragmentShader);
    expect(one.uniforms.contactMap!.value).toBe(a.texture);
    expect(two.uniforms.contactMap!.value).toBe(b.texture);
    expect(one.uniforms.fieldOrigin!.value).toBe(a.origin);
    for (const [key, entry] of Object.entries(sky)) expect(one.uniforms[key]).toBe(entry);
    sky.evening.value = 0.84;
    expect(two.uniforms.evening!.value).toBe(0.84);
    expect([Earth, Display, TowerGlass]).toEqual([9, 10, 11]);
    expect(one.fragmentShader).toContain(skyLightGLSL);
    const glass = one.fragmentShader.indexOf("suzhouSky(reflection)");
    const display = one.fragmentShader.indexOf("totalEmissiveRadiance+=diffuseColor.rgb*.57");
    expect(glass).toBeGreaterThan(0);
    expect(display).toBeGreaterThan(glass);
    expect(one.fragmentShader.indexOf("float patina=")).toBeGreaterThan(display);
    expect(one.fragmentShader.match(/texture2D\(contactMap,localUV\)/g) ?? []).toHaveLength(1);
  } finally {
    wall.dispose();
    other.dispose();
    sky.paper.value.dispose();
    a.texture.dispose();
    b.texture.dispose();
  }
});
