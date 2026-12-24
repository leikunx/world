// XMU campus photograph 077. All dimensions below are estimates, except
// for the location of the bank and the track shared with the walk surface.
import { paintedTube as tube } from "./football-goal";
import type { Campus } from "./campus";
import { fieldLevel } from "./heightmap";
import { Paving } from "./postcard-paving";
import { barsStart as start, barsYaw } from "./track-plan";

const blue = "#1e3bac",
  cap = "#c02343",
  yellow = "#ebb446",
  steel = "#b0b7bd";
// Position along the bank, setback towards the field, length and rail height.
// Do not bridge across the foot of the west stair.
export const barPairs = [
  [9.5, 5.45, 3.25, 1.04],
  [14.2, 5.45, 3.25, 1.04],
  [18.9, 5.45, 3.25, 1.04],
  [24.1, 5.45, 3.52, 1.36],
  [32.36, 4.9, 3.35, 1.36],
] as const;
export const climbingSets = [23.4, 30.4] as const;

function sandStrip(c: Campus) {
  const p = new Paving();
  // The crushed-stone apron narrows towards the first curve.
  p.quad([-1, 0.023, -1.8], [-1, 0.023, 8.9], [30.5, 0.023, 8.9], [47, 0.023, -3.96], "#d1b291");
  p.quad([-1, 0.025, -1.8], [47, 0.025, -3.96], [47, 0.025, -5.24], [13, 0.025, -3.46], "#c9a574");
  p.slab(-1, 30.55, 8.9, 10.15, 0.028, "#4ba172");
  p.quad(
    [30.48, 0.03, 8.9],
    [30.48, 0.03, 10.15],
    [47.16, 0.03, -3.04],
    [47, 0.03, -3.96],
    "#4ba172",
  );
  p.slab(-1, 30.55, 8.82, 8.93, 0.039, "#dfcba9");
  // The grass-side white stripe in 077 lies beyond the green rubber.
  p.slab(-1, 30.4, 10.15, 11.63, 0.026, "#488248");
  p.slab(-1, 30.4, 11.25, 11.33, 0.033, "#f3eee0");
  // Fine grains and swept footprints stay in one mesh, independent of the
  // shared vegetation generator.
  let seed = 77;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < (c.high ? 1900 : 420); i++) {
    const x = random() * 43,
      z = random() * (Math.min(8.7, 32 - 0.79 * x) + 1.55) - 1.55;
    const size = 0.014 + 0.032 * random();
    p.slab(
      x - size,
      x + size,
      z - size * 0.59,
      z + size * 0.59,
      0.031,
      i % 3 ? "#b99066" : "#ead2ac",
    );
  }
  p.finish(c);
}
export function exerciseArea(c: Campus) {
  c.place(start.x, start.z, barsYaw);
  c.base = fieldLevel;
  sandStrip(c);
  const rail = (
    x: number,
    h: number,
    z: number,
    r: number,
    len: number,
    tint: string,
    axis: "x" | "y" | "z",
  ) =>
    c.add(
      tube,
      x,
      h,
      z,
      r,
      len,
      r,
      tint,
      0,
      axis === "x" ? Math.PI / 2 : 0,
      axis === "z" ? Math.PI / 2 : 0,
    );
  function leg(x: number, z: number, height: number, r = 0.047, color = blue) {
    rail(x, 0.024 + height / 2, z, r, height, color, "y");
    rail(x, 0.079, z, r * 1.55, 0.101, "#526279", "y");
    rail(x, height + 0.018, z, r * 1.13, 0.07, cap, "y");
    c.solid(x, z, r * 2.04, r * 2.04, height + 0.06, true);
  }
  // Vertical wall bars at the near end of the apron.
  for (let i = 0; i <= 5; i++) {
    const x = 0.28 + i * 1.19,
      z = -0.59;
    leg(x, z, 2.62);
    if (i < 5)
      for (let j = 0; j < 10; j++)
        rail(x + 0.595, 0.31 + 0.244 * j, z, 0.023, 1.19, j === 9 ? blue : "#283f77", "x");
  }
  c.solid(3.25, -0.59, 5.92, 0.07, 2.62, true);
  // Fixed horizontal bars, with the crossbars running parallel to the bank.
  for (let i = 0; i <= 12; i++) {
    const x = 9.2 + 1.44 * i,
      z = -1.66 - 0.044 * x,
      h = 2.29 + 0.12 * Math.floor(Math.min(i, 11) / 4);
    leg(x, z, h);
    if (i !== 12) {
      c.add(tube, x + 0.72, h - 0.08, z - 0.03168, 0.022, 1.444, 0.022, steel, 0.044, Math.PI / 2);
      for (const side of [-1, 1])
        rail(x + 0.72 + 0.628 * side, h - 0.08, z - 0.03168, 0.034, 0.136, blue, "x");
    }
  }
  // Low paired rails. Collide with each run, not the space around the set.
  for (const [x, z, length, h] of barPairs) {
    for (const s of [-1, 1]) {
      const v = z + s * 0.305;
      for (const k of [-1, 1]) leg(x + k * (length * 0.5 - 0.4), v, h - 0.005, 0.032);
      rail(x, h + 0.04, v, 0.04, length, yellow, "x");
      for (const end of [-1, 1])
        rail(x + end * (length * 0.5 - 0.036), h + 0.04, v, 0.044, 0.072, "#dbc594", "x");
      c.solid(x, v, length, 0.075, h + 0.083, true);
    }
  }
  // Paired overhead ladders. Yellow returns are visible against the steps.
  for (const [i, x] of climbingSets.entries()) {
    const z = i === 0 ? 1.85 : 0.56,
      n = i === 0 ? 1 : 3;
    for (let b = 0; b <= n; b++)
      for (const side of [-1, 1]) {
        const u = x + 3.15 * b,
          v = z + side * 0.52;
        leg(u, v, 2.185, 0.052);
        rail(u, 2.35, v, 0.047, 0.39, yellow, "y");
        rail(u, 2.157, v, 0.055, 0.081, steel, "y");
      }
    for (const side of [-1, 1])
      rail(x + 1.575 * n, 2.54, z + side * 0.52, 0.05, 3.15 * n + 0.08, yellow, "x");
    for (let j = 0; j <= 9 * n; j++) rail(x + j * 0.35, 2.525, z, 0.026, 1.033, yellow, "z");
  }
}
