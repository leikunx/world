import type { DirectionalLight, PCFShadowMap, Vector3, WebGLRenderer } from "three";

// Reuse the last shadow until the eye moves past the local threshold or the scene changes.
export function sunShadows(
  renderer: Pick<WebGLRenderer, "shadowMap">,
  sun: DirectionalLight,
  direction: Vector3,
  options: { filter: typeof PCFShadowMap; lightweight: boolean; reach: number; step: number },
) {
  const { filter, lightweight, reach, step } = options;
  const size = lightweight ? 1024 : 2048;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = filter;
  renderer.shadowMap.autoUpdate = false;
  sun.castShadow = true;
  const shadow = sun.shadow;
  shadow.mapSize.set(size, size);
  const camera = shadow.camera;
  camera.left = camera.bottom = -reach;
  camera.right = camera.top = reach;
  camera.near = 8;
  camera.far = 146;
  camera.updateProjectionMatrix();
  shadow.bias = -0.00022;
  shadow.normalBias = 0.033;
  shadow.radius = 2.16;
  const anchor = direction.clone().setScalar(1e4);
  const snap = (v: number) => Math.round(v / 2) * 2;
  return function focus(eye: Vector3, force = false, groundY = 0) {
    if (force || anchor.distanceToSquared(eye) > step * step) {
      anchor.copy(eye);
      sun.target.position.set(snap(eye.x), Math.round(groundY), snap(eye.z));
      sun.position.copy(sun.target.position).addScaledVector(direction, 77);
      renderer.shadowMap.needsUpdate = true;
    }
  };
}
