import { expect, test } from "bun:test";
import * as T from "three";
import { contact } from "../src/contact";
import { surfaces } from "../src/finishes";

test("wall windows use the signed tangent before local contact darkens the surface", () => {
  const ground = contact();
  const noise = new T.Texture();
  const wall = surfaces(noise, ground);
  try {
    const shader = {
      uniforms: {},
      vertexShader: T.ShaderLib.lambert.vertexShader,
      fragmentShader: T.ShaderLib.lambert.fragmentShader,
    } as Parameters<typeof wall.onBeforeCompile>[0];
    wall.onBeforeCompile(shader, {} as T.WebGLRenderer);
    expect(shader.uniforms.paper!.value).toBe(noise);
    expect(shader.uniforms.contactMap!.value).toBe(ground.texture);
    expect(shader.uniforms.fieldOrigin!.value).toBe(ground.origin);
    ground.update({ x: 14.25, z: -0.2, yaw: 0, pitch: 0 });
    expect(shader.uniforms.fieldOrigin!.value.toArray()).toEqual([-36, -51]);
    expect(shader.vertexShader).toContain("place=position; plane=normal; kind=finish;");
    const f = shader.fragmentShader;
    expect(f).toContain("if(kind>9.5&&abs(plane.y)<.75)");
    expect(f).toContain("dot(P.xz,vec2(-plane.z,plane.x))");
    const panes = f.indexOf("totalEmissiveRadiance+=panes");
    expect(panes).toBeGreaterThan(0);
    expect(panes).toBeGreaterThan(f.indexOf("#include <color_fragment>"));
    expect(f.indexOf("texture2D(contactMap,localUV)")).toBeGreaterThan(panes);
    expect(f).toContain("mix(.314,.81,glass)");
    expect(shader.uniforms.evening).toBeUndefined();
  } finally {
    wall.dispose();
    noise.dispose();
    ground.texture.dispose();
  }
});
