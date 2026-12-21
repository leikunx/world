import * as T from "three";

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
  };
}
