import type { Camera } from "three";

// A fixed still can freeze a passer-by halfway through the lens. Estimate
// its footprint in this lens, including the actual zoom and aspect ratio.
// Use the interpolated position on screen. No simulation state is changed.
export function fillsStill(
  camera: Camera,
  x: number,
  y: number,
  z: number,
  height: number,
  half: number,
  width: number,
  dx = 1,
  dz = 0,
) {
  const view = camera.matrixWorldInverse.elements;
  const lens = camera.projectionMatrix.elements;
  const depth = -(x * view[2] + y * view[6] + z * view[10] + view[14]);
  const reach = half + width + height * 0.5;
  if (depth + reach <= 0 || depth - reach > height * lens[5]) return false;

  let left = 1,
    right = -1,
    bottom = 1,
    top = -1;
  for (let i = 0; i < 8; i++) {
    const u = i & 1 ? half : -half;
    const v = i & 2 ? width : -width;
    const px = x + u * dx - v * dz;
    const py = y + (i & 4 ? 0.5 : -0.5) * height;
    const pz = z + u * dz + v * dx;
    const d = -(px * view[2] + py * view[6] + pz * view[10] + view[14]);
    if (d <= 0) continue;
    const h = ((px * view[0] + py * view[4] + pz * view[8] + view[12]) * lens[0]) / d;
    const k = ((px * view[1] + py * view[5] + pz * view[9] + view[13]) * lens[5]) / d;
    left = Math.min(left, h);
    right = Math.max(right, h);
    bottom = Math.min(bottom, k);
    top = Math.max(top, k);
  }
  // Preserve background traffic and subjects at the edge of the scene.
  return (
    left < 0.16 &&
    right > -0.16 &&
    top > 0 &&
    bottom < 0 &&
    Math.min(1, top) - Math.max(-1, bottom) > 1.12 &&
    Math.min(1, right) - Math.max(-1, left) > 0.52
  );
}
