import { type Layout, range } from "./layout";

// Parabolic transverse ribs with straight purlins. Keep the dimensions
// independent for the pool canopy and the larger spectator hall.
export function vaultedRoof(
  r: Layout,
  span: number,
  depth: number,
  eave: number,
  rise: number,
  bays: number,
  steel: string,
  closed: boolean,
) {
  const n = 24,
    cell = span / n;
  const top = (x: number) => eave + rise * (1 - ((2 * x) / span) ** 2);
  range(n, cell, (x, i) => {
    const y = top(x),
      slope = Math.atan((-8 * rise * x) / (span * span));
    r.box("ivory", x, y + 0.09, 0, cell / Math.cos(slope) + 0.018, 0.17, depth, 0, 0, slope);
    if (i % 2 === 0) r.box(steel, x - cell / 2, top(x - cell / 2) - 0.05, 0, 0.102, 0.107, depth);
    for (const s of [-1, 1])
      if (closed) {
        const h = top(x) - eave + 0.05;
        r.box("chalk", x, eave + h * 0.5, s * (depth / 2 - 0.007), cell + 0.025, h, 0.17);
      }
    range(bays + 1, (depth - 0.35) / bays, (z) => {
      const length = cell / Math.cos(slope) + 0.027;
      r.box(steel, x, y - 0.228, z, length, 0.412, 0.083, 0, 0, slope);
      r.box(steel, x, y - 0.433, z, length, 0.034, 0.228, 0, 0, slope);
      if (i % 5 === 2) {
        r.round("iron", x, y - 0.5, z, 0.204, 0.133);
        r.round("lamp", x, y - 0.572, z, 0.187, 0.019);
      }
    });
  });
  for (const s of [-1, 1]) {
    r.box(steel, (s * span) / 2, eave - 0.275, 0, 0.193, 0.354, depth);
    range(bays + 1, (depth - 0.35) / bays, (z) => {
      r.box(steel, s * (span / 2 - 0.651), eave - 0.623, z, 1.676, 0.092, 0.148, 0, 0, -s * 0.565);
    });
  }
}
