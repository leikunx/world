// A count or a cross-ratio checks one local feature only. Neither is a face
// score. All coordinates refer to the original image, including on a sheet.
const requireValue = (ok, message) => { if (!ok) throw Error(message); };
export function measureMarks(type, points, tolerance, bounds) {
  const [x, y, w, h] = bounds;
  requireValue(Array.isArray(points) && points.length <= 256 && points.every(p =>
    Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) &&
    p[0] >= x && p[0] < x + w && p[1] >= y && p[1] < y + h),
    "局部标点缺失或超出原图、图格范围");
  requireValue(new Set(points.map(p => p.join(","))).size === points.length, "局部标点重复");
  requireValue(Number.isFinite(tolerance) && tolerance > 0, "缺少标点误差范围");
  if (type === "计数") return { count: points.length };
  requireValue(type === "交比" && points.length === 4, "交比需要四个同线点");
  const [[ax,ay],,,[dx,dy]] = points;
  const length = Math.hypot(dx-ax,dy-ay);
  const u = (dx-ax)/length, v = (dy-ay)/length;
  const projection = points.map(([px,py]) => (px-ax)*u + (py-ay)*v);
  const residual = Math.max(...points.map(([px,py]) => Math.abs((px-ax)*v - (py-ay)*u)));
  requireValue(residual <= tolerance, "标点不共线");
  requireValue(projection.slice(1).every((t,i) => t - projection[i] > 2*tolerance),
    "标点顺序不符或误差范围重叠");
  // Projective invariant AC·BD / (AD·BC). Its extrema occur at endpoints
  // of the four non-overlapping intervals on the marked axis.
  const crossRatio = ([a,b,c,d]) => (c-a)*(d-b)/((d-a)*(c-b));
  const values = Array.from({ length: 16 }, (_,mask) =>
    crossRatio(projection.map((t,i) => t + ((mask>>i)&1 ? tolerance : -tolerance))));
  requireValue(values.every(Number.isFinite), "标点尺度无法计算");
  return { ratio: crossRatio(projection), low: Math.min(...values), high: Math.max(...values) };
}
