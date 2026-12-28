import {
  Color,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  OrthographicCamera,
  Scene,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Camera,
  type WebGLRenderer,
} from "three";
import { artReflectionTreeLimit, artReflectionUniforms } from "./arts-reflections";
import { artFront } from "./arts-square-plan";
import { tree } from "./grove";
import { Builder, type Library } from "./kit";
import { trees } from "./plantings";

const columns = 4;
const outwardX = Math.sin(artFront[2]);
const outwardZ = Math.cos(artFront[2]);
const forecourtTrees = trees
  .filter(({ x, z, willow }) => {
    const dx = x - artFront[0];
    const dz = z - artFront[1];
    return !willow && Math.hypot(dx, dz) < 35 && dx * outwardX + dz * outwardZ > -1.5;
  })
  .sort((a, b) => distanceFromDoor(a.x, a.z) - distanceFromDoor(b.x, b.z))
  .slice(0, artReflectionTreeLimit)
  .map((tree) => {
    const { x, y, z, h, r } = tree;
    const yaw = Math.atan2(artFront[0] - x, artFront[1] - z);
    return {
      tree,
      yaw,
      center: new Vector4(x, y + h / 2, z, 1 / (r * 2.76)),
      plane: new Vector3(Math.sin(yaw), Math.cos(yaw), 1 / (h * 1.13)),
    };
  });
const rows = Math.ceil(forecourtTrees.length / columns);
const eye = new Vector3();
function distanceFromDoor(x: number, z: number) {
  return Math.hypot(x - artFront[0], z - artFront[1]);
}

function captureTrees(lib: Library, renderer: WebGLRenderer, low: boolean) {
  const capture = new Builder(lib, low);
  const sourceLeaves = lib.materials.leaves;
  const leaf = new MeshBasicMaterial({
    map: sourceLeaves.map,
    alphaTest: sourceLeaves.alphaTest,
    side: sourceLeaves.side,
  });
  const wood = new MeshBasicMaterial();
  const shift = new Matrix4(),
    scale = new Matrix4(),
    yaw = new Matrix4(),
    center = new Matrix4();
  for (const [index, site] of forecourtTrees.entries()) {
    const counts = new Map([...capture.items.values()].map((set) => [set, set.matrices.length]));
    tree(capture, site.tree);
    shift
      .makeTranslation((index % columns) + 0.5, Math.floor(index / columns) + 0.5, 0)
      .multiply(scale.makeScale(site.center.w, site.plane.z, 1))
      .multiply(yaw.makeRotationY(-site.yaw))
      .multiply(center.makeTranslation(-site.center.x, -site.center.y, -site.center.z));
    for (const set of capture.items.values()) {
      const start = counts.get(set) ?? 0;
      for (let i = start; i < set.matrices.length; ++i) set.matrices[i]!.premultiply(shift);
    }
  }
  for (const [key, set] of capture.items) {
    // The sprayed leaves use the same cards, tint and alpha cutout as the
    // grove. Ground-shadow decals do not belong to a tree's silhouette.
    if (set.mat === lib.materials.shadow) capture.items.delete(key);
    else set.mat = set.mat === sourceLeaves ? leaf : wood;
  }

  const scene = new Scene();
  const canopy = capture.build("弼时艺术馆 · 反射树冠");
  scene.add(canopy);
  const camera = new OrthographicCamera(0, columns, rows, 0, 0.1, 24);
  camera.position.z = 12;
  const tile = low ? 48 : 64;
  const atlas = new WebGLRenderTarget(columns * tile, rows * tile, { stencilBuffer: false });
  const previous = renderer.getRenderTarget();
  const face = renderer.getActiveCubeFace();
  const level = renderer.getActiveMipmapLevel();
  const clear = renderer.getClearColor(new Color()).clone();
  const alpha = renderer.getClearAlpha();
  try {
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(atlas);
    renderer.clear();
    renderer.render(scene, camera);
  } catch (error) {
    atlas.dispose();
    throw error;
  } finally {
    renderer.setRenderTarget(previous, face, level);
    renderer.setClearColor(clear, alpha);
    for (const mesh of canopy.children) {
      if (mesh instanceof InstancedMesh) mesh.dispose();
    }
    leaf.dispose();
    wood.dispose();
  }
  return atlas;
}

export function prepareArtReflections(
  lib: Library,
  renderer: WebGLRenderer,
  view: Camera,
  low: boolean,
) {
  const uniforms = artReflectionUniforms(lib);
  if (!uniforms || uniforms.artsAtlasReady.value || !rows) return;
  view.getWorldPosition(eye);
  if (eye.y > 25 || distanceFromDoor(eye.x, eye.z) > 54) return;

  const atlas = captureTrees(lib, renderer, low);
  const { artsAtlas, artsAtlasReady, artsGrid, artsTrees, artsPlanes, artsTreeCount } = uniforms;
  artsGrid.value.set(1 / columns, 1 / rows);
  for (const [index, site] of forecourtTrees.entries()) {
    artsTrees.value[index]!.copy(site.center);
    artsPlanes.value[index]!.copy(site.plane);
  }
  artsTreeCount.value = forecourtTrees.length;
  artsAtlas.value = atlas.texture;
  artsAtlasReady.value = 1;
  renderer.domElement.addEventListener(
    "webglcontextrestored",
    () => {
      artsAtlas.value = null;
      artsAtlasReady.value = 0;
      atlas.dispose();
    },
    { once: true },
  );
}
