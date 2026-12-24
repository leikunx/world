import * as T from "three";
import type { Layout } from "./layout";

// The occupancy grid can miss narrow chair legs. Add a single soft footprint
// draw for furniture that meets the floor. Keep the geometry on the support
// level, including the higher rows of a lecture theatre.
export function contacts(layout: Layout) {
  const objects = layout.stops.filter(
    (o) =>
      o.w > 0.16 &&
      o.d > 0.16 &&
      o.top - o.bottom > 0.21 &&
      layout.levels.some((f) => Math.abs(f.y - o.bottom) < 0.001),
  );
  const plane = new T.PlaneGeometry().rotateX(-Math.PI / 2);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -0.2,
    polygonOffsetUnits: -1,
    vertexShader: `
    attribute vec3 footprint;
    varying vec3 extents;
    varying vec2 here;
    void main(){
      extents=footprint;
      here=position.xz*(footprint.xy+vec2(.93));
      gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader: `
    varying vec3 extents;
    varying vec2 here;
    void main(){
      vec2 gap=abs(here)-extents.xy*.5;
      float d=extents.z>.5?length(here)-extents.x*.5:length(max(gap,vec2(0.)))+min(max(gap.x,gap.y),0.);
      float a=.18*(1.-smoothstep(-.21,.403,d))+.136*(1.-smoothstep(-.19,.078,d));
      gl_FragColor=vec4(.041,.023,.018,a);
    }`,
  });
  const mesh = new T.InstancedMesh(plane, material, objects.length);
  const size = new Float32Array(objects.length * 3);
  const model = new T.Object3D();
  for (const [i, o] of objects.entries()) {
    size[i * 3] = o.w;
    size[i * 3 + 1] = o.d;
    size[i * 3 + 2] = o.round ? 1 : 0;
    model.position.set(o.x, o.bottom + 0.0007, o.z);
    model.rotation.y = o.yaw;
    model.scale.set(o.w + 0.93, 1, o.d + 0.93);
    model.updateMatrix();
    mesh.setMatrixAt(i, model.matrix);
  }
  plane.setAttribute("footprint", new T.InstancedBufferAttribute(size, 3));
  mesh.renderOrder = -1;
  return mesh;
}
