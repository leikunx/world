import { expect, test } from "bun:test";
import { MeshLambertMaterial, MeshPhongMaterial, ShaderLib, type WebGLRenderer } from "three";
import { reflectedLight, shadeTabletWall } from "../src/shuren-light";

function compile(material: MeshLambertMaterial | MeshPhongMaterial) {
  const source = material instanceof MeshPhongMaterial ? ShaderLib.phong : ShaderLib.lambert;
  const shader = { ...source, uniforms: {} } as Parameters<typeof material.onBeforeCompile>[0];
  material.onBeforeCompile(shader, {} as WebGLRenderer);
  return shader;
}

test("the current floor reflects the flat board and keeps the old furnishings in comparison editions", () => {
  const current = new MeshPhongMaterial();
  const comparison = new MeshPhongMaterial();
  reflectedLight(current);
  reflectedLight(comparison, true);

  expect(current.customProgramCacheKey()).not.toBe(comparison.customProgramCacheKey());
  const currentShader = compile(current);
  const comparisonShader = compile(comparison);
  expect(currentShader.fragmentShader).toContain("mix(plaster,vec3(.16,.066,.047),panel)*wall");
  expect(currentShader.fragmentShader).toContain("glow*(1.-wall)");
  expect(currentShader.fragmentShader).toContain("float wallContact");
  for (const removed of ["float casework", "float bronze", "float plinth", "vec2 delta"]) {
    expect(currentShader.fragmentShader).not.toContain(removed);
    expect(comparisonShader.fragmentShader).toContain(removed);
  }
  expect(currentShader.uniforms.courtLight?.value).toBe(1);
  expect(comparisonShader.uniforms.courtLight?.value).toBe(1);
});

test("the board wall shades its lower edge and skirting in world coordinates", () => {
  const plain = new MeshLambertMaterial();
  const lining = new MeshLambertMaterial();
  shadeTabletWall(lining);

  expect(lining.customProgramCacheKey()).not.toBe(plain.customProgramCacheKey());
  const shader = compile(lining);
  expect(shader.vertexShader).toContain("localPoint=instanceMatrix*localPoint");
  expect(shader.vertexShader).toContain("tabletWallPoint=(modelMatrix*localPoint).xyz");
  expect(shader.fragmentShader).toContain("outgoingLight*=1.-.16*belowBoard-.1*skirting");
  expect(shader.fragmentShader).toContain("#include <opaque_fragment>");
});
