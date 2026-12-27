import { MathUtils, type PerspectiveCamera } from "three";
import { chenCenter } from "./chen-plaza";

// The Letters mesh in chen-jiageng.glb is almost planar. For the whole statue,
// the head and the near edge of the flowerbed sit at different depths.
const subjects = {
  inscription: {
    range: 4.38,
    low: 1.236,
    high: 2.465,
    front: 1.058,
    back: 1.058,
    halfWidth: 0.481,
  },
  statue: { range: 11.35, low: 0.12, high: 6.625, front: 4.9, back: 0.61, halfWidth: 4.9 },
};

export function frameChenPhoto(
  camera: PerspectiveCamera,
  subject: keyof typeof subjects,
  ground: number,
  room: { height: number; top: number; bottom: number },
) {
  const { range, low, high, front, back, halfWidth } = subjects[subject];
  const { height, top, bottom } = room;
  const margin = 16;
  const topRay = 1 - (2 * (top + margin)) / height;
  const bottomRay = 1 - (2 * (bottom - margin)) / height;
  const nearDepth = range - front;
  const farDepth = range - back;
  const vertical = (high - low) / (topRay * farDepth - bottomRay * nearDepth);
  // The widest ray to a circular bed brushes its edge. The lettering lies
  // flat across the front of the plinth, closer to the camera.
  const across = subject === "statue" ? Math.sqrt(range ** 2 - halfWidth ** 2) : nearDepth;
  const horizontal = halfWidth / (across * (camera.aspect - (2 * margin) / height));
  const halfFov = Math.max(vertical, horizontal, subject === "statue" ? 0.52 : 0);
  // Fit the vertical interval at each depth. The midpoint of the valid eye
  // heights leaves space under the motto while keeping the stone square on.
  const eye = (high - topRay * farDepth * halfFov + low - bottomRay * nearDepth * halfFov) / 2;
  const { x, z, yaw } = chenCenter;
  camera.position.set(x + Math.sin(yaw) * range, ground + eye, z + Math.cos(yaw) * range);
  camera.lookAt(x, ground + eye, z);
  camera.fov = MathUtils.radToDeg(2 * Math.atan(halfFov));
}
