import { inField } from "./field-plan";
import { links, walks } from "./covered-plan";
import { gap, seeded, wings, inside, pond, pathWidth, survey } from "./site";
export type Tree = {
  x: number;
  z: number;
  h: number;
  r: number;
  seed: number;
  tone: number;
  y: number;
};
export const beds = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
].map(([a, s]) => ({ x: 115.5 + a! * 16.5, z: -34 + s! * 19.8, direction: s! }));
export const yards = [-53.9, -13.9];
function plantings() {
  const trees: Tree[] = [];
  const r = seeded(90652);
  function add(x: number, z: number, height: number, y = 0, slim = 1) {
    const h = height * (0.87 + 0.24 * r()),
      radius = h * slim * (0.3 + 0.08 * r());
    if (
      inside(x, z, pond) ||
      inField(x, z) ||
      wings.some(
        ([, u, v, w, d]) =>
          Math.abs(x - u) < w / 2 + radius + 0.36 && Math.abs(z - v) < d / 2 + radius + 0.36,
      )
    )
      return;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < (t.r + radius) * 0.56)) return;
    trees.push({ x, z, h, r: radius, seed: Math.floor(r() * 1e7), tone: r(), y });
  }
  function row(x: number, z: number, u: number, v: number, n: number, h: number, spread = 0.8) {
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      add(x + (u - x) * k + spread * (r() - 0.5), z + (v - z) * k + spread * (r() - 0.5), h);
    }
  }
  for (const { x, z, direction } of beds) {
    add(x - 3, z, 6.9, 0.33);
    add(x + 2.85, z + direction * 1.3, 5.3, 0.33);
    add(x + 4.9, z - direction * 1.14, 3.95, 0.33);
  }
  for (const v of yards)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) add(9 + 10.3 * i, v + s * 6.87 + r() - 1, 6.4 + r() * 2, 0.21);
    }
  row(2, -146, 1, 19, 23, 7.9);
  row(-10, -135, -12, 13, 23, 9.6);
  row(-54, -122, -58.2, -3, 21, 8.9);
  row(12, -91, 58, -90, 8, 7.1);
  row(4, -122, 61, -120, 10, 9.4);
  row(62, -89, 62, -121, 6, 6.54);
  row(74, -91, 74, -113, 5, 5.6);
  row(82, -111.34, 101, -112, 4, 5.75);
  row(82, -97.8, 115, -97.58, 6, 5.27);
  row(109, -132, 126, -132, 4, 5);
  row(143, -149, 143, -120, 5, 7.1);
  row(151.7, -133, 152.6, -59, 12, 5.84, 0.32);
  row(144, -66, 144, -50, 3, 5.8, 0.2);
  row(144, -20, 145, 16, 6, 5.7, 0.5);
  row(162, -156, 162, -57, 13, 8.4);
  row(161, -10, 174, 23, 6, 7.6);
  row(195, -172, 195, 145, 35, 11.7);
  row(-162, -158, 142, -159, 47, 10);
  row(-171, -146, -173, 6, 22, 8.9);
  row(-163, 18, -105, 45, 10, 8.5);
  row(-95, 48, -29, 97, 11, 7.8);
  row(-8, 120, 61, 178, 14, 8.6);
  row(61, 179, 142, 122, 14, 8.8);
  row(143, 120, 183, 38, 13, 7);
  // Keep the southern row beyond the last curved running lane.
  row(-91.2, 23.2, -93.4, 44, 6, 8.1);
  row(-80, 58, -26, 66, 8, 7.4);
  row(-12, 72, 11, 83, 5, 7.3);
  row(2, 22, 136, 25, 23, 8.3);
  row(58, 65, 135, 65, 11, 7.1);
  row(58, 109, 115, 109, 10, 7.5);
  row(69, 131, 131, 131, 10, 6.3);
  row(155, 77, 135, 116, 8, 7.8);
  row(5, 64, 5, 114, 9, 6);
  row(16, 81, 15, 115, 6, 6.7);
  // Apply the final clearances after seeding. A local change to one road
  // must not move the rest of the avenue into existing saves.
  const ways = survey.filter(({ kind }) => kind === "building" || pathWidth(kind));
  const roofs = [
    ...links,
    ...walks.map(({ x, z, step, bays }) => {
      const end = z + step * bays;
      return [x - 2.46, x + 2.46, Math.min(z, end) - 0.5, Math.max(z, end) + 0.5] as const;
    }),
  ];
  return trees.filter(({ x, z, h, r }) => {
    // Canopies shade the pavement, trunks stay off it. Both must clear
    // the walls of the north-up survey and the roofs of the covered route.
    for (const { kind, p } of ways) {
      const wall = kind === "building";
      if (wall && inside(x, z, p)) return false;
      const margin = wall ? r + 0.1 : pathWidth(kind) / 2 + h * 0.045;
      for (let i = 1; i < p.length; i++) if (gap(x, z, p[i - 1]!, p[i]!) < margin) return false;
    }
    return !roofs.some(
      ([l, u, n, s]) => Math.hypot(Math.max(l - x, 0, x - u), Math.max(n - z, 0, z - s)) < r,
    );
  });
}
export const trees = plantings();
