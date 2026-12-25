import * as T from "three";
import profile from "./sea-horizon.json" with { type: "json" };
import { studyLight } from "./light-study";

// The western islands and the coast beyond them are kilometres past the
// playable border. Depth-test against the rendered coast, leaving the real
// coordinates intact so a change of eye height still changes the silhouette.
export function distantShore(scene: T.Scene) {
  const positions: number[] = [],
    strength: number[] = [],
    indices: number[] = [];
  for (const { pairs, radius } of profile.profiles.slice().reverse()) {
    const start = strength.length;
    const opacity = radius < 8500 ? 0.63 : radius < 20000 ? 0.36 : 0.26;
    for (const [bearing, level] of pairs) {
      const a = (bearing! * Math.PI) / 1440;
      const x = profile.origin[0]! + radius * Math.cos(a),
        z = profile.origin[1]! + radius * Math.sin(a);
      const n = strength.length;
      positions.push(x, -180, z, x, level!, z);
      strength.push(opacity * 0.48, opacity);
      if (n !== start) indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("strength", new T.Float32BufferAttribute(strength, 1));
  geometry.setIndex(indices);
  const material = new T.ShaderMaterial({
    uniforms: { ...studyLight },
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
    vertexShader: `
    attribute float strength;
    varying float haze;
    varying float level;
    void main(){
      level=position.y;
      haze=strength*(1.-smoothstep(55.,245.,cameraPosition.y));
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      gl_Position.z=gl_Position.w;
    }`,
    fragmentShader: `
    uniform float amberWeight,nightWeight,cloudWeight;
    varying float haze;
    varying float level;
    void main(){
      vec3 color=mix(vec3(.088,.151,.207),vec3(.102,.096,.154),amberWeight);
      color=mix(color,vec3(.152,.193,.216),cloudWeight);
      color=mix(color,vec3(.006,.012,.028),nightWeight);
      gl_FragColor=vec4(color,haze*smoothstep(-9.,3.,level));
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = "白城外海 · 远岸轮廓";
  mesh.renderOrder = -4;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}
