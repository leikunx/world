import { crossings, deckHeight } from "./crossings";
import { local } from "./survey";
import { Finish as F, type Pieces } from "./kit";

// J08-04/05/08/09 show two tapering cantilever ribs, transverse ties,
// and a short fan of stays. Their heights and exact span are estimates.
const p = crossings.find((s) => s.shape === "cable")!;
const half = p.width * 0.5 - 0.13;
const axis = p.length * 0.305;
const base = deckHeight(p, axis);
const curve = Array.from({ length: 17 }, (_, i) => {
  const t = (i * Math.PI) / 32;
  return {
    x: axis + 5.9 * (1 - Math.cos(t)),
    y: base - 0.23 + 8.22 * Math.sin(t),
    w: 1.42 - (0.856 * i) / 16,
  };
});
const members: {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  angle: number;
  shade: number;
  detail: boolean;
}[] = [];
function segment(
  x: number,
  y: number,
  a: number,
  b: number,
  z: number,
  h: number,
  d: number,
  shade: number,
  detail = false,
) {
  const angle = Math.atan2(b - y, a - x);
  members.push({
    x: (x + a) / 2,
    y: (y + b) / 2,
    z,
    w: Math.hypot(a - x, b - y) + 0.013,
    h,
    d,
    angle,
    shade,
    detail,
  });
}
for (const s of [-1, 1]) {
  const z = s * half;
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1]!,
      b = curve[i]!;
    segment(a.x, a.y, b.x, b.y, z, (a.w + b.w) * 0.5, 0.51, 0xcdd4d5);
    if (i % 2 === 0) {
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const dx = Math.sin(angle) * b.w * 0.5,
        dy = Math.cos(angle) * b.w * 0.5;
      segment(b.x - dx, b.y + dy, b.x + dx, b.y - dy, z, 0.04, 0.524, 0x556066, true);
    }
    if (i > 4 && i < 15 && i % 2 === 1) {
      const x = axis - 4.32 - 1.61 * (i - 5);
      segment(x, deckHeight(p, x) + 0.38, b.x, b.y, z, 0.052, 0.047, 0x354149, true);
    }
    if (i >= 6 && i <= 14 && s === 1)
      members.push({
        x: b.x,
        y: b.y,
        z: 0,
        w: 0.16,
        h: 0.143,
        d: 2 * half,
        angle: 0,
        shade: 0x35434a,
        detail: false,
      });
  }
}

export function moonFrame(b: Pieces) {
  b.frame(p);
  for (const m of members) {
    b.tier(m.detail ? 1 : 0);
    b.box(m.x, m.y, m.z, m.w, m.h, m.d, m.shade, F.Steel, 0, 0, m.angle);
  }
  b.tier(1);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const q = curve[12 + j]!;
      b.put("drum", q.x, q.y, side * half, 0.23, 0.534, 0.23, 0x59626b, F.Steel, 0, Math.PI / 2);
    }
  }
  b.frame();
}

export function moonColliders(
  add: (x: number, z: number, w: number, d: number, high: number, low: number, yaw: number) => void,
) {
  for (const m of members) {
    if (m.detail && m.w < 2) continue;
    // Short oriented boxes follow the inclines, leaving the walkway clear.
    const n = Math.ceil(m.w / 0.75);
    for (let i = 0; i < n; i++) {
      const a = m.w * ((i + 0.5) / n - 0.5);
      const q = local(p, m.x + a * Math.cos(m.angle), m.z);
      const sin = Math.abs(Math.sin(m.angle)),
        cos = Math.abs(Math.cos(m.angle));
      const dy = ((sin * m.w) / n + cos * m.h) * 0.5,
        y = m.y + a * Math.sin(m.angle);
      add(q.x, q.z, (cos * m.w) / n + sin * m.h, m.d, y + dy, y - dy, p.yaw);
    }
  }
}
