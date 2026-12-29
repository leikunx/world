// Geometry is annotated on the original pixels, never on a resized HTML preview.
// A single two-point similarity transform cannot stretch, shear, mirror or warp a panel.
const assert = (condition, msg) => { if (!condition) throw Error(msg); };
const point = (p, [x, y, w, h]) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) &&
  p[0] >= x && p[1] >= y && p[0] <= x + w && p[1] <= y + h;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const keys = m => m && typeof m === "object" && !Array.isArray(m) ? Object.keys(m).sort() : [];
const same = (a, b) => JSON.stringify(keys(a)) === JSON.stringify(keys(b));
const cross = (p, q, r) => (q[0]-p[0])*(r[1]-p[1]) - (q[1]-p[1])*(r[0]-p[0]);

export function validRect(rect, width, height) {
  return Array.isArray(rect) && rect.length === 4 && rect.every(Number.isInteger) &&
    rect[0] >= 0 && rect[1] >= 0 && rect[2] > 0 && rect[3] > 0 &&
    rect[0] + rect[2] <= width && rect[1] + rect[3] <= height;
}

function validate(data, rect) {
  const points = a => Array.isArray(a) && a.every(p => point(p, rect));
  const pair = data?.标尺;
  assert(points(pair) && pair.length === 2 && dist(...pair) > 0, "标尺缺失或退化");
  const checks = Object.values(data.关键点 ?? {});
  assert(keys(data.关键点).length >= 3 && points(checks) &&
    checks.every(p => !pair.some(q => dist(p, q) === 0)) &&
    checks.some(p => cross(checks[0], checks[1], p) !== 0), "需三个以上独立且不共线的实景关键点");
  assert(keys(data.构件).length > 0, "缺少开口或特征构件");
  for (const shape of [data.外轮廓, ...Object.values(data.构件)]) {
    assert(points(shape) && shape.length >= 3 && shape.length <= 2048 &&
      Math.abs(shape.reduce((s, p, i) => s + cross(shape[0], p, shape[(i + 1) % shape.length]), 0)) > 0,
      "轮廓越界或退化");
  }
}

// Scan the same rows for both polygons. Include the entire union, including
// candidate parts outside the reference silhouette. No matching on backgrounds.
function spans(poly, y) {
  const xs = [];
  let prev = poly.at(-1);
  for (const p of poly) {
    if ((p[1] > y) !== (prev[1] > y)) xs.push(prev[0] + (y-prev[1])*(p[0]-prev[0])/(p[1]-prev[1]));
    prev = p;
  }
  return xs.sort((a,b) => a-b);
}
const length = xs => xs.reduce((s, x, i) => s + (i % 2 ? x : -x), 0);

export function overlap(a, b) {
  const ys = a.concat(b).map(p => p[1]);
  const low = Math.min(...ys), high = Math.max(...ys);
  const step = (high-low)/2048;
  let both = 0, total = 0;
  for (let k=0; k<2048; k++) {
    const y = low + (k + 0.5) * step;
    const p = spans(a,y), q = spans(b,y);
    total += length(p) + length(q);
    for (let i=0,j=0; i<p.length && j<q.length;) {
      both += Math.max(0, Math.min(p[i+1],q[j+1]) - Math.max(p[i],q[j]));
      if (p[i+1] <= q[j+1]) i += 2;
      else j += 2;
    }
  }
  assert(total > 0, "轮廓为空");
  return Math.min(1, both / (total - both));
}

export function compareGeometry(ref, output, referenceBox, outputBox) {
  validate(ref, referenceBox);
  validate(output, outputBox);
  assert(same(ref.关键点, output.关键点) && same(ref.构件, output.构件), "关键点或构件清单不一致");
  const [a,b] = ref.标尺, [p,q] = output.标尺;
  const scale = dist(a,b)/dist(p,q);
  const angle = Math.atan2(b[1]-a[1], b[0]-a[0]) - Math.atan2(q[1]-p[1], q[0]-p[0]);
  const c = scale * Math.cos(angle), s = scale * Math.sin(angle);
  const align = ([x,y]) => [a[0]+(x-p[0])*c-(y-p[1])*s, a[1]+(x-p[0])*s+(y-p[1])*c];
  const range = d => {
    const v = ref.外轮廓.map(u => u[d]);
    return Math.max(...v) - Math.min(...v);
  };
  const diagonal = Math.hypot(range(0), range(1));
  const error = Math.max(...keys(ref.关键点).map(k => dist(ref.关键点[k], align(output.关键点[k]))));
  const silhouette = overlap(ref.外轮廓, output.外轮廓.map(align));
  const elements = Object.fromEntries(keys(ref.构件).map(k => [k, overlap(ref.构件[k], output.构件[k].map(align))]));
  const landmarks = Math.max(0, 1 - error / diagonal);
  const score = 100 * Math.min(landmarks, silhouette, ...Object.values(elements));
  assert(Number.isFinite(score), "无法计算匹配度");
  return { score, silhouette, elements, landmarks, maxErrorPx: error, diagonalPx: diagonal };
}
