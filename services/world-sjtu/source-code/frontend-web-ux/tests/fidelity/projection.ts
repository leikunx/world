// Test-only isolation pass in the browser, one pixel per survey sample. No
// reference images, map, postprocessing, atmosphere or unrelated meshes.
import * as T from "three";
const renderer = new T.WebGLRenderer({
  antialias: false,
  alpha: true,
  preserveDrawingBuffer: true,
});
const scene = new T.Scene();
const surface = new T.ShaderMaterial({
  side: T.DoubleSide,
  vertexShader:
    "attribute vec4 palette; varying vec4 rgba; varying vec3 v; void main(){rgba=palette; vec4 p=modelViewMatrix*vec4(position,1.); v=p.xyz;gl_Position=projectionMatrix*p;}",
  fragmentShader:
    "varying vec4 rgba; varying vec3 v; void main(){vec3 n=normalize(cross(dFdx(v),dFdy(v)));float f=.69+.4*max(0.,dot(n,vec3(-.45,.65,.61)));gl_FragColor=vec4(abs(rgba.w*255.-3.)<.5?vec3(88.,151.,161.)/255.:rgba.xyz*f,1.);}",
});
function vector([x, y, z]: number[]) {
  return new T.Vector3(x, z, -y);
}
function attach(raw: string) {
  for (const obj of [...scene.children]) {
    scene.remove(obj);
    (obj as T.Mesh).geometry.dispose();
  }
  const buf = Uint8Array.from(atob(raw), (ch) => ch.charCodeAt(0));
  const input = new Float32Array(buf.buffer),
    n = buf.length / 40;
  const xyz = new Float32Array(9 * n),
    colors = new Uint8Array(12 * n);
  for (let i = 0; i < n; i++) {
    xyz.set(input.subarray(10 * i, 10 * i + 9), 9 * i);
    const color = buf.subarray(40 * i + 36, 40 * i + 40);
    for (let j = 0; j < 3; j++) colors.set(color, 12 * i + 4 * j);
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute("position", new T.BufferAttribute(xyz, 3));
  mesh.setAttribute("palette", new T.BufferAttribute(colors, 4, true));
  scene.add(new T.Mesh(mesh, surface));
}
function project(p: Record<string, any>) {
  const [w, h] = p.分辨率,
    sy = p.正交高度 / 2,
    sx = (sy * w) / h;
  const cam = new T.OrthographicCamera(-sx, sx, sy, -sy, p.裁面[0], p.裁面[1]);
  cam.position.copy(vector(p.位置));
  cam.up.copy(vector(p.上方向));
  cam.lookAt(vector(p.目标));
  cam.updateMatrixWorld();
  renderer.setSize(w, h, false);
  renderer.render(scene, cam);
  if (renderer.getContext().isContextLost()) throw Error("Lost projection context");
  return {
    png: renderer.domElement.toDataURL().split(",")[1],
    camera: cam.matrixWorld.toArray(),
    projection: cam.projectionMatrix.toArray(),
    triangles: renderer.info.render.triangles,
  };
}
Object.assign(window, { attach, project });
