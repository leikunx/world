// Mirror MD-CAD-3's documented full frame comparison. No background credit,
// image registration, normalisation, or resizing. RGBA input is 8-bit sRGB.
import { Matrix4, Vector3 } from "three";
import assert from "node:assert/strict";

export function compareFrames(a, b, w, h, block = 8, cut = 128) {
  assert(
    [w, h, block].every((n) => Number.isInteger(n) && n > 0),
    "Invalid frame dimensions",
  );
  assert(Number.isInteger(cut) && cut >= 1 && cut <= 255, "Invalid alpha threshold");
  assert(a.length === w * h * 4 && a.length === b.length);
  let union = 0,
    common = 0,
    error = 0,
    similarity = 0;
  const diff = Buffer.alloc(3 * w * h),
    mask = Buffer.alloc(w * h);
  for (let y = 0; y < h; y += block)
    for (let x = 0; x < w; x += block) {
      let l = 0,
        r = 0,
        ll = 0,
        rr = 0,
        lr = 0,
        weight = 0;
      const x1 = Math.min(x + block, w),
        y1 = Math.min(y + block, h);
      for (let j = y; j < y1; j++)
        for (let k = x; k < x1; k++) {
          const p = j * w + k,
            i = p * 4;
          const ma = a[i + 3] >= cut,
            mb = b[i + 3] >= cut;
          if (!ma && !mb) continue;
          weight++;
          const left = ma ? 0.2126 * a[i] + 0.7152 * a[i + 1] + 0.0722 * a[i + 2] : 0;
          const right = mb ? 0.2126 * b[i] + 0.7152 * b[i + 1] + 0.0722 * b[i + 2] : 0;
          l += left;
          r += right;
          ll += left * left;
          rr += right * right;
          lr += left * right;
          if (ma && mb) {
            common++;
            mask[p] = 255;
            for (let n = 0; n < 3; n++) {
              const e = Math.abs(a[i + n] - b[i + n]);
              error += e;
              diff[3 * p + n] = e;
            }
          } else {
            mask[p] = ma ? 85 : 170;
            diff[3 * p + (ma ? 0 : 2)] = 255;
            error += 3 * 255;
          }
        }
      if (!weight) continue;
      union += weight;
      const n = (x1 - x) * (y1 - y);
      l /= n;
      r /= n;
      const cov = lr / n - l * r;
      const variance = ll / n - l * l + rr / n - r * r;
      const ssim =
        ((2 * l * r + 6.5025) * (2 * cov + 58.5225)) /
        ((l * l + r * r + 6.5025) * (variance + 58.5225));
      similarity += weight * Math.min(1, ssim);
    }
  if (!union) throw Error("Empty pair");
  return {
    diff,
    mask,
    union,
    common,
    IoU: common / union,
    RGB: 1 - error / (union * 3 * 255),
    SSIM: similarity / union,
  };
}

function matrixError(a, b) {
  assert(a.length === 16 && b.length === 16 && [...a, ...b].every(Number.isFinite));
  return Math.max(...a.map((v, i) => Math.abs(v - b[i])));
}
function transform(world, projection) {
  return new Matrix4().fromArray(projection).multiply(new Matrix4().fromArray(world).invert());
}
// Use the registered target and all eight corners, including those outside the screen.
// The frame must match in the transform AND in pixel coordinates.
export function cameraError(camera, feature, frame, box) {
  const world = feature.世界矩阵,
    proj = feature.投影矩阵;
  const ref = transform(world, proj),
    test = transform(frame.camera, frame.projection);
  const points = [camera.目标];
  for (let i = 0; i < 8; i++)
    points.push([box[i & 1][0], box[(i >> 1) & 1][1], box[(i >> 2) & 1][2]]);
  const [w, h] = camera.分辨率;
  const pixels = points.map((p) => {
    const a = new Vector3(...p).applyMatrix4(ref);
    const b = new Vector3(...p).applyMatrix4(test);
    return Math.hypot(((a.x - b.x) * w) / 2, ((a.y - b.y) * h) / 2);
  });
  return {
    matrix: Math.max(matrixError(frame.camera, world), matrixError(frame.projection, proj)),
    pixel: Math.max(...pixels),
    viewport: frame.viewport[0] === w && frame.viewport[1] === h,
    count: points.length,
  };
}
