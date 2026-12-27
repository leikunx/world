import * as T from "three";

// Flight and walking ease the field of view continuously. A small change
// stays inside the margin of an existing capture. Compare to the capture,
// never the preceding frame, so a gradual zoom cannot accumulate drift.
export function sameCoverage(captured: T.Matrix4, current: T.Matrix4) {
  const a = captured.elements,
    b = current.elements;
  return (
    Math.abs(b[0] - a[0]) < a[0] * 0.03 &&
    Math.abs(b[5] - a[5]) < a[5] * 0.03 &&
    a[8] === b[8] &&
    a[9] === b[9] &&
    a[10] === b[10] &&
    a[14] === b[14]
  );
}

// Only a staged entrance will need a second shader pass. Start the
// optional helper with the district download. A stalled import must
// never delay the handoff from the entrance to the full campus.
export function loadDistrictShaders(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  renderer: T.WebGLRenderer,
  target: T.WebGLRenderTarget | null = null,
) {
  let prepare: ((district: T.Scene) => Promise<void>) | undefined;
  void import("./district-shaders")
    .then(({ stageDistrict }) => {
      prepare = stageDistrict(scene, camera, renderer, target);
    })
    .catch((error) => console.warn("District shaders will compile on demand", error));
  return (district: T.Scene) => prepare?.(district);
}

function visibleMeshes(root: T.Scene, camera: T.PerspectiveCamera) {
  root.updateMatrixWorld();
  camera.updateMatrixWorld();
  const frustum = new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  const visible = new T.Group();
  root.traverseVisible((node) => {
    if (
      node instanceof T.Mesh &&
      node.layers.test(camera.layers) &&
      (!node.frustumCulled || node.intersectsFrustum(frustum))
    ) {
      // A temporary view for compile(). Group.add() would reparent the
      // mesh and change its transform and visibility in the real scene.
      visible.children.push(node);
    }
  });
  return visible;
}

// Submit the first view's programs together before any draw needs their
// link results. Direct visits have no second scene to prepare.
export function sceneDraw(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
  let first = true;
  return (scene: T.Scene) => {
    if (first) {
      first = false;
      renderer.compile(visibleMeshes(scene, camera), camera, scene);
    }
    renderer.render(scene, camera);
    scene.userData.paintHeadlights?.();
  };
}
