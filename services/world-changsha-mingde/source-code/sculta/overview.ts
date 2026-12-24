// Render the exported GLBs independently of the web scene. The drawings share
// an orthographic camera, so a white / colour comparison reveals registration
// errors. Keep this out of the interactive application's asset graph.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export async function overview(name: "campus" | "detailed") {
  const { scene: source } = await new GLTFLoader().loadAsync("/inspection/" + name + ".glb");
  const scene = new T.Scene();
  const groups = new Map<T.Material, { geometry: T.BufferGeometry; matrices: T.Matrix4[] }>();
  let count = 0;
  source.updateMatrixWorld(true);
  source.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    const mat = obj.material;
    if (Array.isArray(mat)) throw Error("Unexpected split material");
    const bucket = groups.get(mat) ?? { geometry: obj.geometry, matrices: new Array<T.Matrix4>() };
    if (bucket.geometry !== obj.geometry) throw Error("Prototype geometry mismatch");
    bucket.matrices.push(obj.matrixWorld);
    groups.set(mat, bucket);
    count++;
  });
  for (const [mat, { geometry, matrices }] of groups) {
    const mesh = new T.InstancedMesh(geometry, mat, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.receiveShadow = mesh.castShadow = true;
    scene.add(mesh);
  }
  const w = 3200,
    h = 2200;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const sun = new T.DirectionalLight(0xfff4e6, 2.31);
  sun.position.set(-263, 341, 194);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(4096);
  Object.assign(sun.shadow.camera, {
    left: -275,
    right: 275,
    top: 270,
    bottom: -270,
    near: 25,
    far: 1050,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.12;
  sun.shadow.bias = -0.000085;
  scene.add(sun, new T.HemisphereLight(0xf5faff, 0xe5dac8, 1.84));
  const scale = 5.53;
  const camera = new T.OrthographicCamera(
    -w / 2 / scale,
    w / 2 / scale,
    h / 2 / scale,
    -h / 2 / scale,
    1,
    2000,
  );
  const target = new T.Vector3(30, 0, -22);
  camera.position.copy(target).add(new T.Vector3(335, 545, 473));
  camera.lookAt(target);
  camera.updateMatrixWorld();
  // Project actual vertices. Rotating a rectangular bounding box around the irregular parcel overstates its width.
  const bounds = new T.Box3().setFromObject(source, true);
  renderer.render(scene, camera);
  const print = document.createElement("canvas");
  print.width = w;
  print.height = h;
  const p = print.getContext("2d")!;
  const ink = "#233b36",
    brick = "#91432a";
  p.fillStyle = "#f4f2ea";
  p.fillRect(0, 0, w, h);
  p.shadowColor = "#3b302444";
  p.shadowBlur = 36;
  p.shadowOffsetY = 21;
  p.drawImage(renderer.domElement, 0, 0);
  p.shadowColor = "transparent";
  const label = (x: number, y: number, text: string, size: number, colour = ink, title = false) => {
    p.fillStyle = colour;
    p.font =
      (title ? "bold " : "500 ") +
      size +
      "px " +
      (title ? '"Songti SC",STSong,serif' : '"PingFang SC","Microsoft YaHei",sans-serif');
    p.fillText(text, x, y);
  };
  const white = name === "campus";
  label(110, 119, "M I N G D E       /      S C U L T A      0" + (white ? 1 : 2), 28, brick);
  label(106, 229, "长沙市明德中学", 82, ink, true);
  label(110, 303, "天心区  ·  书香路校区      /      " + (white ? "白模鸟瞰" : "校园鸟瞰"), 34);
  const north = new T.Vector3(0, 0, -1).project(camera).sub(new T.Vector3().project(camera));
  const angle = Math.atan2(north.x * w, north.y * h);
  const point = new T.Vector2(2960, 210);
  p.save();
  p.translate(point.x, point.y);
  p.rotate(angle);
  for (const sign of [-1, 1]) {
    p.fillStyle = sign < 0 ? brick : ink;
    p.beginPath();
    p.moveTo(0, sign * 68);
    p.lineTo(-18, 0);
    p.lineTo(18, 0);
    p.closePath();
    p.fill();
  }
  p.restore();
  label(point.x + Math.sin(angle) * 113 - 18, point.y - Math.cos(angle) * 113 + 13, "北", 35);
  p.fillStyle = ink;
  p.fillRect(2795, 361, scale * 50, 4);
  for (const m of [0, 25, 50]) p.fillRect(2795 + m * scale, 349, 4, 15);
  label(2882, 343, "50 m", 30);
  label(112, h - 129, "© OpenStreetMap contributors  ·  ODbL 1.0", 28);
  label(112, h - 85, "建筑高度与外观为模型推定，仅供校园漫游与设计参考。", 27);
  const png = print.toDataURL("image/png");
  for (const m of scene.children) if (m instanceof T.InstancedMesh) m.dispose();
  for (const [mat, { geometry }] of groups) {
    mat.dispose();
    geometry.dispose();
  }
  sun.shadow.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return { png, count, dimensions: bounds.getSize(new T.Vector3()).toArray() };
}
