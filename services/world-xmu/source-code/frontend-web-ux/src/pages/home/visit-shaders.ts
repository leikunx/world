import type * as T from "three";

// Prepare a newly arrived model using the same lights and linear target as
// the next desktop frame. The current scene stays playable during linking.
export function visitShaders(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  renderer: T.WebGLRenderer,
  target: T.WebGLRenderTarget,
) {
  return async (model: T.Object3D) => {
    if (renderer.getContext().isContextLost()) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const previous = renderer.getRenderTarget();
      let ready: Promise<T.Object3D>;
      try {
        if (previous !== target) renderer.setRenderTarget(target);
        ready = renderer.compileAsync(model, camera, scene);
      } finally {
        // Never keep the renderer bound to this pass across an await.
        if (previous !== target) renderer.setRenderTarget(previous);
      }
      // A lost context or stalled driver must not hold a trip to the dock.
      // Three can finish on first use if the warm-up misses its deadline.
      await Promise.race([
        ready,
        new Promise<void>((resolve) => {
          timer = setTimeout(resolve, 250);
        }),
      ]);
    } catch (error) {
      console.warn("Nearby shaders will compile on demand", error);
    } finally {
      clearTimeout(timer);
    }
  };
}
