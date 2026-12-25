import * as T from "three";
import type { Light } from "./daylight";
import { Finish } from "./finish-kind";

// Approximate light falling on paths, in the same metre frame as Land.
// One bilinear sample replaces hundreds of forward point lights. Brush
// strength, falloff and colour are estimates, not measured illuminance.
export function lampField(small: boolean) {
  const w = small ? 1024 : 2048,
    h = w / 2,
    scale = w / 3072;
  const buffer = new Uint8Array(w * h);
  const texture = new T.DataTexture(buffer, w, h, T.RedFormat);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  function add(x: number, z: number, height: number, power: number) {
    const u = (x + 1536) * scale - 0.5,
      v = (z + 1152) * scale - 0.5;
    const radius = Math.min(20, Math.max(3.5, height * 2.27)) * scale;
    for (let row = Math.max(0, Math.ceil(v - radius)); row <= Math.min(h - 1, v + radius); row++)
      for (
        let col = Math.max(0, Math.ceil(u - radius));
        col <= Math.min(w - 1, u + radius);
        col++
      ) {
        const dev = ((row - v) ** 2 + (col - u) ** 2) / (radius * radius);
        if (dev > 1) continue;
        const at = row * w + col;
        const space = 255 - buffer[at]!;
        buffer[at] = buffer[at]! + Math.round((space * power * (1 - dev) ** 2) / (1 + 3 * dev));
      }
  }
  return { texture, add };
}
export function illuminate(scene: T.Scene, light: Light, small: boolean) {
  const field = lampField(small);
  light.lamps.value = field.texture;
  const processed = new WeakSet<T.Object3D>();
  const points: number[] = [],
    power: number[] = [];
  // Instance coordinates already include each structure's pose, including
  // sloped aisles. Strip off the building owner bits before reading finish.
  function include(mesh: T.Object3D) {
    if (!(mesh instanceof T.InstancedMesh) || processed.has(mesh)) return;
    processed.add(mesh);
    const info = mesh.geometry.getAttribute("surfaceInfo");
    if (!info) return;
    const matrix = mesh.instanceMatrix.array;
    for (let i = 0; i < info.count; i++) {
      if ((info.getX(i) & 15) !== Finish.Lamp) continue;
      const x = matrix[i * 16 + 12]!,
        y = matrix[i * 16 + 13]!,
        z = matrix[i * 16 + 14]!;
      if (y < 1.2 || y > 24) continue;
      const size = Math.max(info.getY(i), info.getZ(i), info.getW(i));
      const scale = Math.min(1, Math.max(0.16, size));
      field.add(x, z, y, y > 14 ? 0.081 * scale : Math.min(0.8, 0.19 + 0.64 * scale));
      points.push(x, y, z);
      power.push(scale);
    }
  }
  const geometry = new T.BufferGeometry();
  const halo = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: { night: light.night },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
    attribute float energy;
    varying float strength;
    void main(){
     vec4 p=modelViewMatrix*vec4(position,1.);
     float depth=max(-p.z,.01);
     strength=energy*smoothstep(1.,5.,depth)*(1.-smoothstep(100.,395.,depth));
     gl_PointSize=clamp(680.*projectionMatrix[1][1]/depth,3.,78.);
     p.z+=min(.42,.1*depth);
     gl_Position=projectionMatrix*p;
    }`,
      fragmentShader: `
    uniform float night;
    varying float strength;
    void main(){
     vec2 q=gl_PointCoord-.5;
     float r=dot(q,q);
     float decay=exp(-r*32.)*.53+exp(-r*352.);
     gl_FragColor=vec4(vec3(1.,.704,.329),decay*night*strength*.79);
    }`,
    }),
  );
  halo.name = "夜间灯晕";
  halo.frustumCulled = false;
  halo.visible = false;
  scene.add(halo);
  let known = -1;
  return (enabled: boolean) => {
    halo.visible = enabled;
    if (!enabled || known === scene.children.length) return;
    // Districts such as the playing fields can arrive after the first frame.
    known = scene.children.length;
    const previous = power.length;
    scene.traverse(include);
    if (previous === power.length) return;
    field.texture.needsUpdate = true;
    geometry.dispose();
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geometry.setAttribute("energy", new T.Float32BufferAttribute(power, 1));
    geometry.computeBoundingSphere();
  };
}
