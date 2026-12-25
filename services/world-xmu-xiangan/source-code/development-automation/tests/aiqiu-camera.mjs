import fs from "node:fs";
import assert from "node:assert/strict";
const spec = JSON.parse(
  fs.readFileSync(
    new URL("../../../test/dataset/003-爱秋体育馆/07-测试用例/航拍诊断.json", import.meta.url),
  ),
);
const points = spec.控制点;
assert.ok(points.length >= 8 && points.every((t) => t.length === 5 && t.every(Number.isFinite)));
// Diagnostic only. Fit pose and vertical FOV, optionally roll. Each held-out
// landmark is predicted by a fresh fit using only the remaining points.
function project([X, Y, Z, yaw, pitch, fov, roll], [x, y, z]) {
  let u = (x - X) * 1.36,
    v = y - Y,
    w = (z - Z) * 1.3,
    r = u * Math.cos(yaw) + w * Math.sin(yaw),
    d = u * Math.sin(yaw) - w * Math.cos(yaw),
    k =
      (1365 * 320) /
      2048 /
      Math.tan((fov * Math.PI) / 360) /
      (d * Math.cos(pitch) - v * Math.sin(pitch)),
    h = v * Math.cos(pitch) + d * Math.sin(pitch);
  return [
    320 + (r * Math.cos(roll) + h * Math.sin(roll)) * k,
    (1365 * 320) / 2048 - (h * Math.cos(roll) - r * Math.sin(roll)) * k,
  ];
}
function fit(skip = -1, n = 7) {
  let p = [
      -76,
      48,
      104,
      Math.atan2(76 * 1.36, 90 * 1.3),
      Math.atan2(39, Math.hypot(76 * 1.36, 90 * 1.3)),
      39,
      0,
    ],
    lambda = 0.001;
  const residual = (p) =>
    points.flatMap((t, i) => (i === skip ? [] : project(p, t).map((v, j) => v - t[j + 3])));
  const cost = (p) => residual(p).reduce((s, x) => s + x * x, 0);
  for (let iter = 0; iter < 80; iter++) {
    let f = residual(p),
      J = p.slice(0, n).map((_, i) => {
        let q = p.slice();
        q[i] += 0.000001;
        return residual(q).map((v, j) => (v - f[j]) * 1e6);
      });
    let A = J.map((r, i) =>
      [...J, f].map((s, j) => r.reduce((a, x, k) => a + x * s[k], 0) * (i === j ? 1 + lambda : 1)),
    );
    for (let i = 0; i < n; i++) {
      let row = A[i].map((x) => x / A[i][i]);
      A = A.map((r, j) => (j === i ? row : r.map((v, k) => v - row[k] * r[i])));
    }
    let q = p.map((v, i) => (i < n ? v - A[i][n] : v));
    if (cost(q) < cost(p) && q[5] > 10 && q[5] < 100) {
      p = q;
      lambda /= 3;
    } else lambda *= 5;
  }
  assert.ok(p.every(Number.isFinite));
  return p;
}
const labels = [
  "平台左",
  "平台右",
  "前墙左",
  "前墙右",
  "前檐左",
  "前檐右",
  "山墙顶",
  "后檐左",
  "后檐右",
  "阶梯上左",
  "阶梯上右",
  "阶梯下左",
  "阶梯下右",
];
assert.equal(labels.length, points.length);
const reports = [6, 7].map((n) => {
  const p = fit(-1, n);
  const errors = points.map((t, i) => {
    const diff = (q) => project(q, t).map((x, j) => x - t[j + 3]);
    const [dx, dy] = diff(fit(i, n));
    const train = Math.hypot(...diff(p)),
      held = Math.hypot(dx, dy);
    assert.ok([train, held].every(Number.isFinite));
    return { 名称: labels[i], 拟合: train, 留一: held, 留一横差: dx, 留一纵差: dy };
  });
  const rms = (k) => Math.sqrt(errors.reduce((a, r) => a + r[k] ** 2, 0) / errors.length);
  const [x, y, z, yaw, pitch, fov, roll] = p;
  return {
    自由度: n,
    局部机位: { x, y, z },
    弧度: { yaw, pitch, roll },
    垂直视角度: fov,
    拟合RMS: rms("拟合"),
    留一RMS: rms("留一"),
    控制点: errors,
  };
});
console.log(JSON.stringify({ 来源: spec.来源, 像素基准宽: 640, 诊断: reports }, null, 2));
