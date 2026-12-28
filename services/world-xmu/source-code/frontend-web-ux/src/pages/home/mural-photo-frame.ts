import { MathUtils, Vector3, type PerspectiveCamera } from "three";
import type { Mural } from "./mural-catalog";
import { muralY, wallPoint } from "./mural-space";

export type MuralFrameBounds = {
  width: number;
  height: number;
  top: number;
  bottom: number;
};

const point = new Vector3();

export function muralPhotoFrame(
  camera: PerspectiveCamera,
  work: Mural,
  eye: readonly [number, number, number],
  fov: number,
  bounds: MuralFrameBounds,
) {
  const [tx, , tz] = wallPoint(work, 0.5, muralY);
  camera.position.set(...eye);
  camera.lookAt(tx, eye[1], tz);
  camera.updateMatrixWorld();

  const low = muralY - work.height / 2;
  const high = muralY + work.height / 2;
  let leftOrRight = 0;
  let near = Infinity;
  let far = 0;
  // Every rib lies between the plan positions of the top and bottom rows.
  // The four corner rays bound the width even for an oblique viewpoint.
  for (const u of [0, 1]) {
    for (const y of [low, high]) {
      point.set(...wallPoint(work, u, y)).applyMatrix4(camera.matrixWorldInverse);
      const depth = -point.z;
      near = Math.min(near, depth);
      far = Math.max(far, depth);
      leftOrRight = Math.max(leftOrRight, Math.abs(point.x) / depth);
    }
  }

  const height = Math.max(1, bounds.height);
  const top = MathUtils.clamp(bounds.top, 0, height);
  const bottom = MathUtils.clamp(bounds.bottom, top, height);
  const room = bottom - top;
  const pad = Math.min(8, room * 0.04);
  const upper = room > 12 ? 1 - (2 * (top + pad)) / height : 0.9;
  const lower = room > 12 ? 1 - (2 * (bottom - pad)) / height : -0.9;
  const topDepth = upper >= 0 ? near : far;
  const bottomDepth = lower <= 0 ? near : far;
  const topScale = upper * topDepth;
  const bottomScale = lower * bottomDepth;
  const aspect = Math.min(Math.max(1, bounds.width) / height, camera.aspect);
  const half = Math.max(
    Math.tan(MathUtils.degToRad(fov / 2)),
    leftOrRight / (aspect * 0.94),
    work.height / Math.max(0.01, topScale - bottomScale),
  );

  // Raise or lower the level camera only when controls would cover the paint.
  const lowest = eye[1] + work.height / 2 - topScale * half;
  const highest = eye[1] - work.height / 2 - bottomScale * half;
  const adjustedY = MathUtils.clamp(eye[1], lowest, highest);
  camera.position.y = MathUtils.clamp(adjustedY, eye[1] - 0.7, eye[1] + 1.65);
  camera.fov = MathUtils.radToDeg(2 * Math.atan(half));
  camera.near = 0.12;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
