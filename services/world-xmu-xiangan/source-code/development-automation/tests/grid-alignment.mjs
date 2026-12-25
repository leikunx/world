import sharp from "sharp";
import { existsSync } from "node:fs";
import { join } from "node:path";
// Diagnose displacement only. Never resample inputs to the acceptance score.
const [refs, dir] = process.argv.slice(2);
sharp.concurrency(1);
sharp.cache(false);
const rows = [];
function edges(data) {
  const out = new Float32Array(128 * 128);
  for (let i = 129; i < out.length - 129; i++)
    out[i] = Math.min(80, Math.hypot(data[i - 1] - data[i + 1], data[i - 128] - data[i + 128]));
  return out;
}
function compare(a, b, dx, dy) {
  let x = 0,
    y = 0,
    xx = 0,
    yy = 0,
    xy = 0;
  for (let j = 16; j < 112; j += 2)
    for (let i = 16; i < 112; i += 2) {
      const u = a[j * 128 + i],
        v = b[(j + dy) * 128 + i + dx];
      x += u;
      y += v;
      xx += u * u;
      yy += v * v;
      xy += u * v;
    }
  const n = 48 * 48;
  return (xy - (x * y) / n) / Math.sqrt(Math.max(1, (xx - (x * x) / n) * (yy - (y * y) / n)));
}
for (let y = 251257; y < 251281; y++)
  for (let x = 435184; x < (y < 251277 ? 435216 : 435208); x++) {
    const bx = x - ((x - 435184) % 4),
      by = y - ((y - 251257) % 4);
    const ref = join(refs, x + "-" + y + ".png"),
      batch = join(dir, bx + "-" + by + ".png");
    if (!existsSync(ref) || !existsSync(batch)) continue;
    const decode = async (s) => edges(await s.resize(128, 128).greyscale().raw().toBuffer());
    const a = await decode(sharp(ref)),
      b = await decode(
        sharp(batch).extract({
          left: (x - bx) * 256,
          top: (y - by) * 256,
          width: 256,
          height: 256,
        }),
      );
    const zero = compare(a, b, 0, 0);
    let best = zero,
      dx = 0,
      dy = 0;
    for (let j = -12; j <= 12; j++)
      for (let i = -12; i <= 12; i++) {
        const r = compare(a, b, i, j);
        if (r > best) {
          best = r;
          dx = i * 2;
          dy = j * 2;
        }
      }
    rows.push({ x, y, zero, best, dx, dy });
  }
const strong = rows.filter((r) => r.best >= 0.35);
const median = (k) => {
  const sorted = strong.map((r) => r[k]).sort((a, b) => a - b);
  const m = sorted.length / 2;
  return sorted.length ? (sorted[Math.floor(m)] + sorted[Math.ceil(m) - 1]) / 2 : null;
};
console.log(
  JSON.stringify({
    count: rows.length,
    strong: strong.length,
    dx: median("dx"),
    dy: median("dy"),
    rows,
  }),
);
