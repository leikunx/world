import assert from "node:assert/strict";
// Manual readings on XQFG-6 scaled to width 480. D estimates in local metres.
// Fit the glass opening only. The sign and fascia are independent checks.
// Visible lower corners meet the landing at 0.45 m. Photo pixels stay fixed.
export const anchors = [
  ["门左下", -9, 0.45, 70.4, 177, 197],
  ["门右下", 9, 0.45, 70.4, 290, 197],
  ["门左上", -9, 10, 70.4, 177, 133],
  ["门右上", 9, 10, 70.4, 290, 133],
  ["馆名中心", 0, 11.14, 70.76, 233, 123],
  ["檐口上沿", 0, 20.89, 71.82, 234, 67],
  ["檐口下沿", 0, 18.70, 71.81, 234, 80],
];
export function poolFit(eye, distance = 110) {
  const project = ([label, x, y, z, u, v], pitch, focal, yaw) => {
    const depth = distance - z;
    const forward = depth * Math.cos(yaw) + x * Math.sin(yaw);
    const horizontal = x * Math.cos(yaw) - depth * Math.sin(yaw);
    const vertical = (y - eye) * Math.cos(pitch) - forward * Math.sin(pitch);
    const scale = focal / (forward * Math.cos(pitch) + (y - eye) * Math.sin(pitch));
    const dx = 240 + horizontal * scale - u,
      dy = 135 - vertical * scale - v;
    return { label, dx, dy, error: Math.hypot(dx, dy) };
  };
  let best = { cost: Infinity };
  for (let i = 0; i <= 3000; i++) {
    const pitch = i / 10000;
    const raw = anchors.slice(0, 4).map((t) => project(t, pitch, 1, 0));
    const focal = 113 / (raw[1].dx - raw[0].dx + 113);
    let yaw = Math.atan(6.5 / focal);
    // Refine focal length against both axes of all four door corners.
    // The sign and fascia never participate in fitting.
    let fitted = focal;
    for (let step = 0; step < 3; step++) {
      let dot = 0,
        norm = 0;
      for (const t of anchors.slice(0, 4)) {
        const u = t[4] - 240,
          v = t[5] - 135;
        const r = project(t, pitch, 1, yaw);
        const x = r.dx + u,
          y = r.dy + v;
        dot += x * u + y * v;
        norm += x * x + y * y;
      }
      fitted = dot / norm;
      const corners = anchors.slice(0, 4);
      const offset = corners.reduce((sum, t) => sum + project(t, pitch, fitted, yaw).dx, 0);
      yaw += offset / (corners.length * fitted);
    }
    const residuals = anchors.map((t) => project(t, pitch, fitted, yaw));
    const cost = residuals.slice(0, 4).reduce((a, r) => a + r.error ** 2, 0);
    if (cost < best.cost)
      best = { cost, pitch, yaw, fov: (360 / Math.PI) * Math.atan(135 / fitted), residuals };
  }
  assert.ok(Number.isFinite(best.fov) && best.fov > 20 && best.fov < 90);
  return best;
}
