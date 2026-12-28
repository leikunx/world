import { boatFactory } from "@libraries/world-actors/boat";
import { canopyFactory } from "@libraries/world-actors/canopy";
import * as T from "three";

// Detailed effects can arrive after a mode change. The animation loop is
// the only place that switches groups, so a late promise cannot remount
// anything or obscure the current view with a refresh prompt.
export function equipment<T>(
  scene: T.Scene,
  root: T.Group,
  build: (parent: T.Group) => Promise<T>,
  base: (parent: T.Group) => T,
  holdUntilFolded = false,
) {
  const detail = new T.Group(),
    simple = new T.Group();
  root.add(detail, simple);
  detail.visible = simple.visible = false;
  let job: Promise<void> | undefined;
  let update: T | undefined;
  let core: T | undefined;
  function prepare() {
    return (job ??= build(detail)
      .then((run) => {
        scene.userData.lightAddedMeshes?.(detail);
        update = run;
      })
      .catch((error) => {
        console.warn("Travel detail unavailable", error);
      }));
  }
  function use(needed: boolean, visible = needed, details = true) {
    if (needed && details && !job) void prepare();
    simple.visible = visible && (!update || (holdUntilFolded && simple.visible));
    detail.visible = needed && !!update && !simple.visible;
    if (simple.visible && !core) {
      core = base(simple);
      scene.userData.lightAddedMeshes?.(simple);
    }
    return simple.visible ? core : detail.visible ? update : undefined;
  }
  return { prepare, use, simple };
}

// Keep a rider supported even on the first frame across the waterline.
// Match the deck height, grip positions and the two jet outlets of surf.ts.
export const hull = boatFactory({
  BoxGeometry: T.BoxGeometry,
  BufferGeometry: T.BufferGeometry,
  CylinderGeometry: T.CylinderGeometry,
  Group: T.Group,
  Mesh: T.Mesh,
  MeshPhongMaterial: T.MeshPhongMaterial,
  SphereGeometry: T.SphereGeometry,
});

// The light rig only exists if the detailed fabric has not arrived by
// deployment. Use a curved, closed airfoil with lines fixed to the moving
// harness. Keep the same wing until it folds so cords never jump mid-glide.
export const parachute = canopyFactory({
  BufferGeometry: T.BufferGeometry,
  Color: T.Color,
  CylinderGeometry: T.CylinderGeometry,
  DoubleSide: T.DoubleSide,
  DynamicDrawUsage: T.DynamicDrawUsage,
  Float32BufferAttribute: T.Float32BufferAttribute,
  Group: T.Group,
  LineBasicMaterial: T.LineBasicMaterial,
  LineSegments: T.LineSegments,
  MathUtils: T.MathUtils,
  Mesh: T.Mesh,
  MeshLambertMaterial: T.MeshLambertMaterial,
  Vector3: T.Vector3,
});
