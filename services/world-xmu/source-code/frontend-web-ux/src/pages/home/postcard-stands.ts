import { type Campus, post } from "./campus";
import { laneWidth, shangxian } from "./track-plan";
import { Paving } from "./postcard-paving";
import { terrainHeight } from "./relief";
import { fieldLevel } from "./heightmap";
import { bays, seatPoint, hall, seats, stand } from "./shangxian";

const fired = ["#996550", "#815648", "#996c5a", "#8b5849", "#af755b", "#925d4a", "#936653"];

// Follow the same paired sections as the underlying stone courses. The front
// edge of every seat is bare limestone. The four stair flights stay clear.
function seatInlays(c: Campus) {
  const p = new Paving();
  const { top, landing, run } = stand;
  const pitch = c.high ? 0.5 : 1;
  function tile(s: number, d: number, y: number): [number, number, number] {
    const { x, z } = seatPoint(s, d);
    return [x, y, z];
  }
  for (const { a, b, kind } of bays) {
    if (kind !== "seats") continue;
    for (const [row, { height, back, depth, wide }] of seats.entries()) {
      const y = height + 0.009;
      const strips = (c.high ? 2 : 1) * (wide ? 2 : 1);
      const width = (depth - 0.29) / strips;
      for (let k = 0; k < strips; k++) {
        const z0 = back + 0.046 + k * width;
        const z1 = z0 + width - 0.011;
        for (let x = a; x < b; x += pitch) {
          const color =
            fired[
              Math.floor(Math.abs(Math.sin(x * 73 + row * 29.51 + k * 12.33)) * 139) % fired.length
            ]!;
          const u = x + 0.006,
            v = x + pitch - 0.006;
          p.quad(tile(u, z0, y), tile(u, z1, y), tile(v, z1, y), tile(v, z0, y), color);
        }
      }
    }
    // Align each dark spindle with the straight rail between existing piers.
    const n = Math.ceil((b - a) / 3.4);
    const divisions = c.high ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const u = a + ((b - a) * i) / n,
        v = u + (b - a) / n;
      for (let j = 1; j < divisions; j++) {
        const t = j / divisions;
        const left = seatPoint(u, landing - 0.34),
          right = seatPoint(v, landing - 0.34);
        const x = left.x + (right.x - left.x) * t,
          z = left.z + (right.z - left.z) * t;
        c.box(x, top + 0.565, z, 0.06, 0.49, 0.06, "#344840");
        if (c.high) c.add(post, x, top + 0.55, z, 0.089, 0.17, 0.089, "#466458");
      }
    }
  }
  p.finish(c);
  for (const s of [-1, 1]) {
    const x = s * 8.31,
      z = landing + run + 0.43;
    c.support(x, 0.46, z, 0.63, 0.88, 0.59, "#db8b1c");
    c.box(x, 0.92, z, 0.71, 0.13, 0.68, "#3b3a33");
    c.box(x, 0.843, z + 0.311, 0.37, 0.091, 0.034, "#37352d");
    c.solid(x, z, 0.68, 0.64, 1);
  }
}

// The running surface already owns all lane lines on desktop and mobile.
// Add the painted numerals just before the home straight finish.
function finishLine(c: Campus) {
  const { x, z, angle, length, radius } = shangxian;
  c.base = terrainHeight(x, z);
  c.place(x, z, -angle);
  const number = length - 0.99;
  const p = new Paving(),
    white = "#f5efe2";
  const line = (x0: number, x1: number, z0: number, z1: number) =>
    p.slab(x0, x1, z0, z1, 0.044, white);
  const strokes = ["bc", "abged", "abgcd", "fgbc", "afgcd", "afgecd"];
  for (const [i, digit] of strokes.entries()) {
    const z = -radius - (i + 0.5) * laneWidth;
    for (const [name, offset] of [
      ["a", 0.47],
      ["g", 0],
      ["d", -0.47],
    ] as const) {
      if (digit.includes(name))
        line(number + offset - 0.054, number + offset + 0.054, z - 0.251, z + 0.251);
    }
    for (const [name, u, v] of [
      ["b", 1, 1],
      ["c", -1, 1],
      ["e", -1, -1],
      ["f", 1, -1],
    ] as const) {
      if (digit.includes(name)) line(number, number + u * 0.515, z + v * 0.15, z + v * 0.258);
    }
  }
  p.finish(c);
}

export function shangxianDetails(c: Campus) {
  const old = c.base;
  c.base = fieldLevel;
  c.place(hall.x, hall.z, hall.yaw);
  seatInlays(c);
  finishLine(c);
  c.base = old;
  c.place();
}
