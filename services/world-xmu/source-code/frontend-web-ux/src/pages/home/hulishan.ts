import * as T from "three";
import { Campus, disk, ridge } from "./campus";
import { terrainHeight } from "./relief";
import { beachPromenade, strandWay } from "./hulishan-line";
import { beachSection as section } from "./seaside-sections";
import { deckCuts } from "./road-surfaces";

type Point = [number, number, number];
const half = section.width / 2;
const outside = half - 0.09;
const clamp = (t: number) => Math.min(1, Math.max(0, t));

// Rows span one railing panel. Interpolate the *same cut* across both
// surfaces so the inside edge cannot separate on a change of bearing.
export function shoreRows() {
  const cuts = deckCuts(beachPromenade);
  const length = cuts.reduce((total, c) => total + c.run, 0);
  const start = terrainHeight(...beachPromenade[0]!) + 0.036;
  const end = terrainHeight(...beachPromenade.at(-1)!) + 0.036;
  const rows = [];
  let run = 0;
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1]!,
      b = cuts[i]!;
    const n = Math.ceil(b.run / 2.32);
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const t = k / n,
        s = run + t * b.run;
      const level =
        section.level -
        (section.level - start) * clamp(1 - s / 65) -
        (section.level - end) * clamp(1 - (length - s) / 26);
      const edge = (offset: number): Point => {
        const [x0, , z0] = a.at(offset, 0),
          [x1, , z1] = b.at(offset, 0);
        const x = x0 + (x1 - x0) * t,
          z = z0 + (z1 - z0) * t;
        const ground = terrainHeight(x, z) + 0.036;
        // Ease the crossfall back to the beach at the two landings.
        const fall = clamp(1 - Math.min(s, length - s) / 8);
        return [x, Math.max(ground, level + fall * (ground - (s < length / 2 ? start : end))), z];
      };
      const left = edge(-half),
        right = edge(half);
      const at = (offset: number, dy = 0): Point => {
        const p = mix(left, right, 0.5 + offset / section.width);
        p[1] += dy;
        return p;
      };
      rows.push({ s, at });
    }
    run += b.run;
  }
  return rows;
}

function mix(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function hulishan(c: Campus) {
  const decks = c.game.bridges;
  if (!decks) return;
  const rows = shoreRows();
  const xyz: number[] = [],
    rgb: number[] = [],
    indices: number[] = [];
  const tone = new T.Color();
  function strip(a: Point, b: Point, d: Point, e: Point, color: string) {
    const n = xyz.length / 3;
    xyz.push(...a, ...b, ...d, ...e);
    tone.set(color);
    for (let i = 0; i < 4; i++) rgb.push(tone.r, tone.g, tone.b);
    indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  const previous = c.base;
  c.base = 0;
  c.place();
  const { rail, enamel, paint, spacing, thickness, column } = section;
  const stone = "#c8bba4";
  const cap = (p: Point, y: number, w: number, h: number, d: number, color: string, angle = 0) => {
    c.box(p[0], p[1] + y, p[2], w, h, d, color, angle);
  };
  let support = spacing / 2;
  // Decouple post spacing from the OSM nodes. Two open ends, never end bars.
  for (const [i, a] of rows.entries()) {
    const b = rows[i + 1];
    for (const sign of [-1, 1]) {
      const side = sign * outside;
      const p = a.at(side),
        q = (b ?? rows[i - 1]!).at(side);
      const angle = Math.atan2(p[2] - q[2], q[0] - p[0]);
      cap(p, rail / 2, 0.13, rail, 0.13, enamel, angle);
      cap(p, rail + 0.023, 0.173, 0.046, 0.17, stone, angle);
      if (!b) continue;
      const mid = mix(p, q, 0.5),
        dy = q[1] - p[1],
        dist = Math.hypot(q[0] - p[0], q[2] - p[2]);
      for (const y of [0.11, 0.84, rail - 0.055])
        c.box(
          mid[0],
          mid[1] + y,
          mid[2],
          Math.hypot(dist, dy) + 0.02,
          y > 0.85 ? 0.11 : 0.059,
          y > 0.85 ? 0.112 : 0.063,
          enamel,
          angle,
          Math.atan2(dy, dist),
        );
      for (let j = 0; j < 10; j++)
        cap(mix(p, q, (j + 0.5) / 10), 0.548, 0.047, 0.913, 0.053, enamel, angle);
      if (sign < 0 && i % 13 === 5) {
        cap(p, 1.91, 0.08, 3.82, 0.08, "#8f9188", angle);
        const light = a.at(side + 0.29);
        cap(light, 3.79, 0.19, 0.08, 0.73, "#c3c0af", angle);
        cap(light, 3.738, 0.14, 0.028, 0.63, "#fff3c7", angle);
      }
      strip(
        a.at(sign * half),
        a.at(sign * half, -thickness),
        b.at(sign * half),
        b.at(sign * half, -thickness),
        paint,
      );
    }
    if (!b) continue;
    const left = a.at(-half),
      right = a.at(half),
      nextL = b.at(-half),
      nextR = b.at(half);
    strip(left, right, nextL, nextR, i % 2 ? "#cabfae" : "#c8bcad");
    decks.add(
      strandWay,
      "白城 · 胡里山栈道",
      left,
      right,
      nextL,
      nextR,
      i === 0 || i === rows.length - 2,
      0.5,
      0.5,
      section.width,
    );
    strip(
      a.at(half, -thickness),
      a.at(-half, -thickness),
      b.at(half, -thickness),
      b.at(-half, -thickness),
      "#968f84",
    );
    const n = Math.round((b.s - a.s) / 0.4);
    for (let k = 0; k < n; k++) {
      const p = mix(left, nextL, k / n),
        q = mix(right, nextR, k / n);
      const v = mix(p, q, 0.5),
        run = Math.hypot(q[0] - p[0], q[2] - p[2]);
      c.box(
        v[0],
        v[1] + 0.002,
        v[2],
        run - 0.18,
        0.005,
        0.014,
        "#9a8e80",
        Math.atan2(p[2] - q[2], q[0] - p[0]),
        Math.atan2(q[1] - p[1], run),
      );
    }
    if (support > b.s) continue;
    const [x, y, z] = mix(a.at(0), b.at(0), (support - a.s) / (b.s - a.s));
    support += spacing;
    const base = terrainHeight(x, z) - 0.18,
      h = y - thickness - base;
    if (h <= 0.08) continue;
    c.support(x, base + h / 2, z, column, h + 0.035, column, "#d4d6ca", 0, disk);
    if (h > 0.6) {
      c.add(disk, x, y - thickness - 0.12, z, column + 0.09, 0.26, column + 0.09, "#c7c7ba");
      c.solid(x, z, 2 * column, 2 * column, h, true);
    }
  }
  // Boulders on the sandward nose, below the seawall, and in the shallows.
  // Do not advance the shared seed used by other landmarks.
  for (const [x, z, w, h, d, turn] of [
    [34, 533, 6, 1.8, 5, 0.24],
    [47, 555, 6.8, 2.1, 4.4, 0.9],
    [66, 580, 5.1, 2.2, 8.3, 0.62],
    [78, 594, 7.3, 2.5, 10, 0.18],
    [76, 607, 5.2, 1.83, 8, 0.74],
    [80, 629, 6, 2.1, 9, 0.37],
    [85, 648, 6, 1.86, 10, 0.22],
    [91, 663, 8, 1.78, 9, 0.56],
    [96, 680, 8, 2.4, 10, 0.21],
    [100, 688, 6, 1.1, 5, 0.66],
    [55, 603, 3, 0.86, 3, 0.9],
    [43, 593, 2.3, 0.69, 2.1, 1.15],
  ] as const) {
    const y = terrainHeight(x, z);
    c.add(ridge, x, y - 0.14, z, w, h, d, "#957958", turn, -0.19, 0.1);
    c.add(
      ridge,
      x - 0.51 * w,
      y - 0.19,
      z + d * 0.23,
      w * 0.74,
      h * 0.67,
      d * 0.88,
      "#645845",
      turn + 0.28,
      0.11,
      -0.09,
    );
  }
  c.base = previous;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(
    geometry,
    new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = "白城 · 胡里山栈道";
  c.scene.add(mesh);
}
