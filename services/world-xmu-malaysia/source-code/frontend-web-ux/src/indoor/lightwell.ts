import { Layout, range, halfTurn as H } from "./layout";
import { bands } from "./elements";
export function opening(r: Layout, radius: number, w: number, d: number, h: number, wood: boolean) {
  const n = Math.ceil(w / 0.179),
    step = w / n;
  range(n, step, (x, i) => {
    const skip = Math.abs(x) < radius ? Math.sqrt(radius ** 2 - x ** 2) : 0;
    const segment = d / 2 - skip;
    for (const s of [-1, 1]) {
      const z = s * (skip + segment / 2);
      r.box(wood ? "slat" : "chalk", x, h + 0.091, z, step + 0.003, 0.182, segment);
      if (wood) r.box(i % 17 === 2 ? "warm" : "oak", x, h - 0.05, z, 0.098, 0.119, segment);
    }
  });
  bands(r, "chalk", 0, h + 0.193, 0, radius, 0.248, 0.576, 0, H * 2, 96);
  bands(r, "atrium", 0, h + 0.065, 0, radius - 0.143, 0.044, 0.049, 0, H * 2, 96);
}
export function well(r: Layout, radius: number, base: number, top: number) {
  const rise = top - base;
  r.round("atrium", 0, top, 0, 2 * radius + 0.93, 0.103);
  bands(r, "atrium", 0, (base + top) * 0.5, 0, radius + 0.36, 0.31, rise, 0, H * 2, 88);
  bands(r, "ivory", 0, top - 0.36, 0, radius, 0.37, 0.22, 0, H * 2, 88);
  for (let i = 0; i < 9; i++) {
    const a = (i * H) / 9;
    r.box("silver", 0, top - 0.216, 0, radius * 2, 0.122, 0.063, a);
  }
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      r.round("chalk", s * radius * 0.776, base + rise * 0.5, t * radius * 0.777, 0.65, rise);
}
