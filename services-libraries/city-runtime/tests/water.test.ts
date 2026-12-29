import { expect, test } from "bun:test";
import { waterShaders } from "../src/water";

const options = {
  depth: "1.5",
  tint: "vec3(.1,.2,.3)",
  fogColor: "vec3(.6)",
  fogAmount: "0.42",
};

test("a plain surface projects world positions and filters the five short waves", () => {
  const { vertexShader, fragmentShader } = waterShaders(options);
  expect(vertexShader).toContain("projected=projection*vec4(p,1.);");
  expect(fragmentShader).toContain("uniform float t;");
  expect(fragmentShader).toContain("float resolved=1.-smoothstep(.7,3.,k*footprint);");
  expect(fragmentShader).toContain("vec2 s=wave(");
  expect(fragmentShader.match(/wave\(vec2\(/g)).toHaveLength(5);
  expect(fragmentShader).toContain("*1.5/max(.22,-transmitted.y)");
  expect(fragmentShader).toContain("vec3 body=vec3(.1,.2,.3);");
  expect(fragmentShader).toContain("lit=mix(lit,vec3(.6),0.42);");
  expect(fragmentShader).toContain("#include <colorspace_fragment>");
});

test("the local swell and depth uniform affect only their own surface", () => {
  const before = waterShaders(options);
  const swell = "wave(vec2(0.,1.),1.,.02,pixel,0.)";
  const next = waterShaders({
    ...options,
    floatUniform: "shallow",
    swell,
    depth: "mix(2.,1.,shallow)",
    tint: "mix(vec3(.5),vec3(.2),shallow)",
    fogAmount: "smoothstep(5.,25.,distance(cameraPosition,p))",
  });
  expect(next.vertexShader).toBe(before.vertexShader);
  expect(next.fragmentShader).toContain("uniform float t,shallow;");
  expect(next.fragmentShader).toContain("vec2 s=" + swell + "+wave(");
  expect(next.fragmentShader).toContain("*mix(2.,1.,shallow)/max(");
  expect(next.fragmentShader).toContain("vec3 body=mix(vec3(.5),vec3(.2),shallow);");
  expect(next.fragmentShader).toContain(
    "lit=mix(lit,vec3(.6),smoothstep(5.,25.,distance(cameraPosition,p)));",
  );
  expect(waterShaders(options)).toEqual(before);
});
