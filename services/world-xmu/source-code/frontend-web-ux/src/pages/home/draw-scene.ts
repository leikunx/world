import * as T from "three";
import { prepareSign } from "./signs";

function visibleMeshes(root: T.Scene, camera: T.PerspectiveCamera) {
  root.updateMatrixWorld();
  camera.updateMatrixWorld();
  const frustum = new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  const visible = new T.Group();
  root.traverseVisible((node) => {
    if (node instanceof T.Mesh && (!node.frustumCulled || node.intersectsFrustum(frustum))) {
      // A temporary view for compile(). Group.add() would reparent the
      // mesh and change its transform and visibility in the real scene.
      visible.children.push(node);
    }
  });
  return visible;
}

// Link the new programs while the gate is still playable. Spread lettering
// and texture uploads over frames so they do not all block the first draw.
function prepareDistrict(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, scene: T.Scene) {
  // The desktop screen pass uses a linear target. Use the same output
  // colour space here or Three will compile a second set of programs.
  const target = renderer.getRenderTarget();
  return async (district: T.Scene) => {
    const visible = visibleMeshes(district, camera);
    await new Promise(requestAnimationFrame);
    if (renderer.getContext().isContextLost()) return;
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.compile(visible, camera, scene);
    } finally {
      renderer.setRenderTarget(previous);
    }
    await new Promise(requestAnimationFrame);
    if (renderer.getContext().isContextLost()) return;
    const uploaded = new Set<T.Texture>();
    let last = performance.now();
    for (const mesh of visible.children) {
      if (!(mesh instanceof T.Mesh)) continue;
      prepareSign(mesh, camera, renderer.domElement.height);
      const texture = mesh.material.map;
      if (!(texture instanceof T.CanvasTexture) || uploaded.has(texture)) continue;
      uploaded.add(texture);
      renderer.initTexture(texture);
      if (performance.now() - last > 4) {
        await new Promise(requestAnimationFrame);
        if (renderer.getContext().isContextLost()) return;
        last = performance.now();
      }
    }
  };
}

// Submit the first view's programs together before any draw needs their
// link results. Direct visits have no second scene to prepare.
export function sceneDraw(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
  let first = true;
  return (scene: T.Scene) => {
    if (first) {
      first = false;
      renderer.compile(visibleMeshes(scene, camera), camera, scene);
      if (scene.userData.streamingGate)
        scene.userData.prepareDistrict = prepareDistrict(renderer, camera, scene);
    }
    renderer.render(scene, camera);
  };
}
