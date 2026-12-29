import { type Campus, post } from "./campus";
import { canopy, flowers } from "./plants";
import type { Outline, Pair } from "./geography";
import { terrainHeight } from "./relief";

// Dataset 136. The four approach lines in the source map end at network
// connections. Three of those nodes are inside bus lanes. Keep the original
// southern landings and continue the northern arms along the same verges.
// Rises, extensions and the number of steps are estimates in game metres.
export function villageCrossing(c: Campus, id: number, path: Outline, w: number, top: number) {
  const [sw, nw, west, east, ne, se] = path;
  const decks = c.game.bridges!;
  const half = w / 2;
  const steel = "#abb3b0",
    base = "#9c9486",
    clay = "#ac5741",
    stripe = "#e8bc75";
  c.base = 0;
  function axis([x, z]: Pair, [u, v]: Pair) {
    c.place(x, z, Math.atan2(z - v, u - x));
    return Math.hypot(u - x, v - z);
  }
  function point(d: number, y: number, lateral: number): [number, number, number] {
    const p = c.project(d, lateral);
    return [p.x, y, p.z];
  }
  function slab(a: number, b: number, y: number, color: string, enter = false) {
    c.box((a + b) / 2, y - 0.231, 0, b - a - 0.001, 0.17, w, base);
    c.box((a + b) / 2, y - 0.078, 0, b - a + 0.001, 0.156, w, color);
    decks.add(
      id,
      "人行天桥",
      point(a, y, -half),
      point(a, y, half),
      point(b, y, -half),
      point(b, y, half),
      enter,
    );
  }
  function fence(a: number, b: number, y: number, h: number, side: number) {
    const z = side * (half - 0.067);
    const pitch = Math.atan2(h - y, b - a);
    const mid = (a + b) / 2;
    const len = Math.hypot(b - a, h - y);
    c.box(mid, (y + h) / 2 + 0.062, z, len + 0.014, 0.16, 0.112, base, 0, pitch);
    for (const v of [0.28, 1.028])
      c.add(
        post,
        mid,
        (y + h) / 2 + v,
        z,
        0.036,
        len + 0.035,
        0.036,
        steel,
        0,
        pitch - Math.PI / 2,
      );
    const count = Math.ceil((b - a) / (c.high ? 0.22 : 0.44));
    for (let i = 0; i <= count; i++) {
      const k = i / count;
      const r = i === 0 || i === count || i % 5 === 0 ? 0.025 : 0.014;
      c.add(post, a + (b - a) * k, y + (h - y) * k + 0.55, z, r, 0.98, r, steel);
    }
  }
  function planter(a: number, sign: number, i: number) {
    const z = sign * (half + 0.121);
    c.box(a, 0.781 + top, z, 1.68, 0.262, 0.317, "#795246");
    c.box(a, 0.91 + top, z, 1.74, 0.068, 0.355, "#854f43");
    c.box(a, 0.946 + top, z, 1.63, 0.017, 0.282, "#423026");
    // Root all sprays in the bed. Small changes in height and lean break up
    // the row without moving a flower box when the graphics tier changes.
    for (let j = -2; j <= 2; j++) {
      const x = a + j * 0.311,
        angle = 2.4 * j + i * 1.73;
      const size = 0.435 + 0.064 * Math.cos(angle + sign);
      const height = top + 0.95 + size * 0.28;
      c.add(
        canopy,
        x,
        height,
        z,
        0.706,
        size,
        0.82,
        "#6b943c",
        Math.sin(angle) * 0.59,
        0.11 * Math.sin(2 * angle),
        0.49 * sign,
      );
      for (let k = 0; k < (c.high ? 2 : 1); k++)
        c.add(
          flowers,
          x + 0.042 * Math.sin(angle),
          height + 0.058,
          z - 0.047 * sign,
          0.55 * (c.high ? 1 : 1.31),
          size * (c.high ? 1 : 1.18),
          1,
          ["#e645c2", "#e269db", "#de5e93", "#f5a6c9"][(i + j + 4 + k) % 4]!,
          0.26 * Math.cos(angle) + k * 1.46,
          0.15 * Math.sin(angle),
          (0.49 - 0.87 * k) * sign,
        );
    }
  }
  function pier(d: number) {
    const p = c.project(d, 0);
    const y = terrainHeight(p.x, p.z) - 0.27;
    c.box(d, (top + y) / 2 - 0.162, 0, 0.61, top - y - 0.31, 0.83, "#bdb9ac");
    // The crossbeam spans the width of the bridge, perpendicular to its deck.
    c.box(d, top - 0.47, 0, w - 0.2, 0.33, 0.81, "#969994", Math.PI / 2);
    c.solid(d, 0, 0.61, 0.83, top - y - 0.31, true);
  }
  function arm(from: Pair, end: Pair, extend: number, inside: number) {
    const length = axis(from, end) + extend;
    const at = c.project(length, 0);
    const y = terrainHeight(at.x, at.z) + 0.035;
    const rises = Math.ceil((top - y) / 0.155);
    const rise = (top - y) / rises;
    const run = 0.335,
      rest = 1.46;
    // Flat 1.05 m apron, two short flights and a full-width landing.
    const start = length - 1.05 - rises * run - rest;
    slab(0, start, top, clay);
    for (const sign of [-1, 1]) {
      fence(sign === inside ? half + 0.055 : 0, start, top, top, sign);
      if (sign === inside)
        for (let d = half + 1.3; d < start - 1; d += 2.12) planter(d, sign, Math.floor(d));
    }
    pier(2.55);
    if (start > 13) pier(start - 0.67);
    for (let d = 1.48; d < start - 0.01; d += 0.74) {
      c.box(d, top + 0.002, 0, 0.012, 0.005, w - 0.03, "#7a4635");
    }
    let a = start;
    let h = top;
    const middle = Math.ceil(rises / 2);
    for (let i = 0; i < rises; i++) {
      if (i === middle) {
        slab(a, a + rest, h, clay);
        for (const sign of [-1, 1]) fence(a, a + rest, h, h, sign);
        a += rest;
      }
      const b = a + run;
      h = top - rise * (i + 1);
      slab(a, b, h, i % 2 ? clay : "#b76045");
      for (const side of [-1, 1])
        c.box(b - 0.072, h + 0.003, side * (half - 0.245), 0.106, 0.007, 0.284, stripe);
      c.box(b - 0.035, h + 0.003, 0, 0.05, 0.006, w - 0.082, i % 5 === 0 ? stripe : "#d79170");
      if (i === middle - 1 || i === rises - 1) {
        const count = i < middle ? middle : rises - middle;
        for (const sign of [-1, 1]) fence(b - count * run, b, h + rise * count, h, sign);
      }
      a = b;
    }
    slab(a, length, y, clay, true);
    for (const sign of [-1, 1]) fence(a, length, y, y, sign);
    // The player moves on the exact upper treads. At road level the
    // solid lower flights keep passing characters out from under the stairs.
    const low = Math.ceil(2.2 / rise) * run + (rises - middle < Math.ceil(2.2 / rise) ? rest : 0);
    c.solid(a - low / 2, 0, low, w, 2.3, true);
  }
  arm(west!, sw!, 0, -1);
  arm(west!, nw!, 6, 1);
  arm(east!, ne!, 8.5, -1);
  arm(east!, se!, 0, 1);
  const span = axis(west!, east!);
  // Leave the turning paths clear of both railings. No pier in a bus lane.
  slab(0, span, top + 0.007, "#a85340");
  for (const sign of [-1, 1]) {
    fence(half, span - half, top, top, sign);
    for (let a = half + 1.2; a < span - half - 1; a += 1.94) planter(a, sign, Math.floor(a));
  }
  for (let i = 0; i < Math.floor((span - 2 * half) / 0.6); i++)
    c.box(half + i * 0.6, top + 0.01, 0, 0.017, 0.004, w - 0.1, "#834d40");
  c.place();
  c.base = undefined;
}
