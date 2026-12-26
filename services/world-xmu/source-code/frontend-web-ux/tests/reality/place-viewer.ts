import * as Three from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { masonry } from "../../src/pages/home/atmosphere";
import { gradeBuildings } from "../../src/pages/home/building-grades";
import { Campus } from "../../src/pages/home/campus";
import { shoppingRow } from "../../src/pages/home/furong-shops";
import { Game } from "../../src/pages/home/game";
import { map, span } from "../../src/pages/home/geography";
import { groundMap } from "../../src/pages/home/grades";
import { setLight, sunVector } from "../../src/pages/home/light-study";
import { fineLeaf, leaf } from "../../src/pages/home/plants";
import { rows } from "../../src/pages/home/public-places";
import { terrainHeight } from "../../src/pages/home/relief";
import { worldSections } from "../../src/pages/home/scenery";
import { batchBounds, staticBounds } from "../../src/pages/home/static-batches";
import { ground } from "../../src/pages/home/terrain";

type Camera = {
  位置: [number, number, number];
  目标: [number, number, number];
  上方向: [number, number, number];
  垂直视野度: number;
  分辨率: [number, number];
  裁面米: [number, number];
};

function loadShops(scene: Three.Scene, game: Game) {
  ground(scene, game, groundMap(true));
  const campus = Campus.forWorld(scene, game, true);
  for (const row of rows) {
    const lot = map.buildings.find(([id]) => id === row.lot);
    if (!lot) throw new Error(`找不到 ${row.label} 对应地块 ${row.lot}`);
    const [, height, outline] = lot;
    const center = span(outline);
    shoppingRow(campus, row, terrainHeight(center.x, center.z), height);
  }
  campus.flush();
}

async function loadGates(scene: Three.Scene, game: Game) {
  const response = await fetch("/assets/siming.glb");
  if (!response.ok) throw new Error(`思明模型加载失败。HTTP ${response.status}`);
  const bytes = await response.arrayBuffer();
  for (const _ of worldSections(scene, game, false, groundMap(true))) {
    // Assemble every section of the static capture scene.
  }
  const { scene: buildings } = await new GLTFLoader().parseAsync(bytes, "");
  gradeBuildings(buildings);
  const materials = new Map<string, Three.MeshLambertMaterial>();
  buildings.traverse((child) => {
    if (!(child instanceof Three.InstancedMesh)) return;
    if (!child.count) {
      child.visible = false;
      return;
    }
    const colors = child.geometry.hasAttribute("color");
    const key = `${String(child.userData.finish ?? "")}/${colors}`;
    let material = materials.get(key);
    if (!material) {
      material = masonry();
      material.vertexColors = colors;
      materials.set(key, material);
    }
    child.material = material;
    child.geometry.computeBoundingBox();
    const matrices = child.instanceMatrix.array;
    if (!(matrices instanceof Float32Array)) throw new Error("模型实例矩阵必须使用 Float32Array");
    staticBounds(
      child,
      batchBounds(child.geometry.boundingBox!, matrices.slice(0, 16 * child.count)),
    );
    child.castShadow = child.userData.kind !== "disk";
    child.receiveShadow = true;
  });
  scene.add(buildings);
  scene.traverse((child) => {
    if (
      child instanceof Three.InstancedMesh &&
      (child.geometry === leaf || child.geometry === fineLeaf)
    )
      child.material.onBeforeRender = Three.Material.prototype.onBeforeRender;
  });
}

async function loadScene(load: (scene: Three.Scene, game: Game) => void | Promise<void>) {
  await document.fonts.ready;
  const scene = new Three.Scene();
  scene.background = new Three.Color("#70c1f1");
  scene.fog = new Three.FogExp2("#b0cfe4", 0.00142);
  scene.userData.fullSigns = true;
  await load(scene, new Game());
  scene.updateMatrixWorld(true);

  const sun = new Three.DirectionalLight(0xffebcd, 3.46);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -21,
    right: 21,
    top: 21,
    bottom: -21,
    near: 1,
    far: 115,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.04;
  sun.shadow.bias = -0.00032;
  scene.add(new Three.HemisphereLight(0xd7e7ff, 0xc2b3a9, 1.29), sun, sun.target);
  setLight(scene, sun, 0);
  return { scene, sun };
}

const canvas = document.querySelector<HTMLCanvasElement>("#view")!;
const status = document.querySelector<HTMLElement>("#status")!;
const renderer = new Three.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = Three.PCFShadowMap;

let shopScene: ReturnType<typeof loadScene> | undefined;
let gateScene: ReturnType<typeof loadScene> | undefined;

async function renderView(id: string | number, view: number) {
  const place = String(id);
  const response = await fetch(`/camera/${encodeURIComponent(place)}/${view}`);
  if (!response.ok) throw new Error((await response.text()) || `未知地点或机位 ${place}/${view}`);
  const { camera: saved, label }: { camera: Camera; label: string } = await response.json();
  const { scene, sun } = await (place.startsWith("35")
    ? (shopScene ??= loadScene(loadShops))
    : (gateScene ??= loadScene(loadGates)));
  const [width, height] = saved.分辨率;
  const camera = new Three.PerspectiveCamera(saved.垂直视野度, width / height, ...saved.裁面米);
  const target = new Three.Vector3().fromArray(saved.目标);
  camera.up.fromArray(saved.上方向);
  camera.position.fromArray(saved.位置);
  camera.lookAt(target);
  camera.updateMatrixWorld(true);
  sun.target.position.copy(target).lerp(camera.position, 0.35);
  sun.position.copy(sun.target.position).addScaledVector(sunVector, 67);
  if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
  renderer.render(scene, camera);
  status.textContent = label;
  return canvas.toDataURL("image/png");
}

Object.assign(window, { renderView });
const query = new URLSearchParams(location.search);
const place = query.get("place");
if (place) {
  status.textContent = "正在载入模型机位。";
  void renderView(place, Number(query.get("view") ?? 1)).catch((error) => {
    status.textContent = String(error);
    console.error(error);
  });
}
