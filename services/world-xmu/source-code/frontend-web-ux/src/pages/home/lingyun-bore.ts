import * as T from "three";
import { type Campus, post } from "./campus";
import { canopy } from "./plants";
import { road, terrainHeight } from "./relief";
import { walks } from "./walk-surfaces";

type Station = { x: number; z: number; nx: number; nz: number; s: number };
type Vertex = [number, number, number, number, number];
const radius = 4.16,
  spring = 0.56,
  kerb = 2.87,
  step = 0.2;
const slices = 32;
const shell = (i: number) => (Math.PI * i) / slices;
const floor = (r: Station, u: number) => terrainHeight(r.x + u * r.nx, r.z + u * r.nz);

// Keep the shared road fixes, including both portals, and ease the
// joints over the intervening spans. The paved path, raised kerbs, lining,
// lamps and side collisions all use the same cross sections.
export function lingyunStations() {
  const path = road(152575078);
  const curve = new T.CatmullRomCurve3(path.map(([x, z]) => new T.Vector3(x, 0, z)));
  const result: Station[] = [];
  for (let k = 1; k < path.length; k++) {
    const [x, z] = path[k - 1]!,
      [x1, z1] = path[k]!;
    const n = Math.ceil(Math.hypot(x1 - x, z1 - z) / 2);
    for (let j = k === 1 ? 0 : 1; j <= n; j++) {
      const t = (k - 1 + j / n) / (path.length - 1);
      const p = curve.getPoint(t),
        dir = curve.getTangent(t),
        prev = result.at(-1);
      const s = prev ? prev.s + Math.hypot(p.x - prev.x, p.z - prev.z) : 0;
      result.push({ x: p.x, z: p.z, nx: dir.z, nz: -dir.x, s });
    }
  }
  return result;
}

function at(r: Station, u: number, y: number, t = u): Vertex {
  return [r.x + r.nx * u, floor(r, u) + y, r.z + r.nz * u, r.s, t];
}

function extend(r: Station, d: number): Station {
  return { ...r, x: r.x - r.nz * d, z: r.z + r.nx * d, s: r.s + d };
}

function lining() {
  const position: number[] = [],
    uv: number[] = [],
    finish: number[] = [],
    rgb: number[] = [],
    index: number[] = [];
  const colours = [
    0x3d4040, 0xa7a697, 0xbfc0b7, 0xa5a7a0, 0xe2dfd2, 0x978d76, 0xb2ac97, 0xe2b94d, 0x6e6654,
    0x628345,
  ];
  const palette = colours.map((c) => new T.Color(c));
  function quad(group: number, a: Vertex, b: Vertex, c: Vertex, d: Vertex) {
    const base = position.length / 3;
    for (const [x, y, z, s, t] of [a, b, c, d]) {
      position.push(x, y, z);
      uv.push(s, t);
      finish.push(group);
      const colour = palette[group]!;
      rgb.push(colour.r, colour.g, colour.b);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  function build(length: number) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(position, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geometry.setAttribute("finish", new T.Float32BufferAttribute(finish, 1));
    geometry.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    geometry.setIndex(index);
    geometry.computeBoundingBox();
    const mesh = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }),
    );
    mesh.name = "凌云隧道衬砌";
    mesh.userData.length = length;
    return mesh;
  }
  return { quad, build };
}

type Profile = ReturnType<typeof lining>;
function roadbed(g: Profile, a: Station, b: Station, inside: boolean, edges = false) {
  const edge = inside ? kerb : radius + 0.13;
  for (const sign of [-1, 1]) {
    const p = sign * edge;
    g.quad(0, at(a, 0, 0.034), at(b, 0, 0.034), at(b, p, 0.034), at(a, p, 0.034));
  }
  for (const u of [0, kerb - 0.12, -kerb + 0.12]) {
    if (u && !edges) continue;
    const half = u ? 0.038 : 0.055;
    g.quad(
      7,
      at(a, u - half, 0.045),
      at(a, u + half, 0.045),
      at(b, u + half, 0.045),
      at(b, u - half, 0.045),
    );
  }
}

function bay(g: Profile, c: Campus, a: Station, b: Station) {
  const axis = Math.atan2(b.x - a.x, b.z - a.z),
    length = b.s - a.s;
  c.place((a.x + b.x) * 0.5, (a.z + b.z) * 0.5, axis);
  const deck = walks(c);
  roadbed(g, a, b, true);
  for (const sign of [-1, 1]) {
    const u = sign * kerb,
      v = sign * radius,
      m = (v + u) * 0.5;
    g.quad(1, at(a, u, step), at(a, v, step), at(b, v, step), at(b, u, step));
    g.quad(6, at(a, u, -0.07), at(a, u, step), at(b, u, step), at(b, u, -0.07));
    g.quad(
      2,
      at(a, v, step, step),
      at(b, v, step, step),
      at(b, v, spring, spring),
      at(a, v, spring, spring),
    );
    const start = floor(a, m) + step,
      end = floor(b, m) + step;
    // A rectangle tangent to a bend leaves a wedge at its outer corner.
    // Extend by the offset of the two road normals at that join.
    const extension =
      0.025 +
      radius *
        Math.max(
          Math.abs(a.nx * Math.sin(axis) + a.nz * Math.cos(axis)),
          Math.abs(b.nx * Math.sin(axis) + b.nz * Math.cos(axis)),
        );
    const rise = (end - start) / length;
    deck.slope(
      c,
      m,
      length / 2 + extension,
      radius - kerb,
      length + 2 * extension,
      end + rise * extension,
      rise * (length + 2 * extension),
      0,
    );
    c.solid(v + sign * 2.09, 0, 4.18, length + 0.39, 6.55);
  }
  function arc(r: Station, i: number) {
    const t = shell(i);
    return at(
      r,
      -radius * Math.cos(t),
      spring + radius * Math.sin(t),
      spring + radius * Math.min(t, Math.PI - t),
    );
  }
  for (let i = 0; i < slices; i++) {
    g.quad(2, arc(a, i), arc(b, i), arc(b, i + 1), arc(a, i + 1));
  }
}

// Close the excavation. The flight lookup uses exactly these triangles;
// a parachute can settle on the ridge but never on a lamp or on foliage.
function overburden(c: Campus, stations: Station[]) {
  const g = lining(),
    length = stations.at(-1)!.s;
  function top(r: Station, u: number, h = 0) {
    const shoulders = Math.min(1, Math.max(0, Math.min(r.s, length - r.s) / 10));
    const depth = Math.sin(Math.PI * Math.max(0, Math.min(1, r.s / length)));
    const rise = depth * (2.41 + 0.47 * Math.sin(0.125 * r.s));
    const y = 6.54 + rise - shoulders * Math.pow(u / 8.35, 2) * 5.05;
    return at(r, u, h || y);
  }
  const first = stations[0]!,
    last = stations.at(-1)!;
  const sections = [extend(first, -0.45), ...stations, extend(last, 0.45)];
  for (let k = 1; k < sections.length; k++) {
    const a = sections[k - 1]!,
      b = sections[k]!;
    for (const side of [-1, 1]) {
      const profile = [0, 2.35, 4.7, 6.6, 8.35];
      for (let j = 1; j < profile.length; j++) {
        const u = profile[j - 1]!,
          v = profile[j]!;
        g.quad(9, top(a, side * u), top(b, side * u), top(b, side * v), top(a, side * v));
      }
      const edge = side * 8.35;
      g.quad(8, top(a, edge), top(b, edge), top(b, edge, -0.54), top(a, edge, -0.54));
      if (k % 3 === 0) {
        const u = side * (3.78 + 2.65 * c.rnd()),
          [x, y, z] = top(a, u);
        c.place(x, z);
        c.base = y;
        for (let j = 0; j < 3; j++)
          c.add(
            canopy,
            0,
            0.68,
            0,
            6.1,
            4.42,
            2.64,
            j === 2 ? "#507130" : "#36572c",
            j * 1.47 + a.s,
            0.05,
            0.04,
          );
      }
    }
  }
  c.base = undefined;
  const rock = g.build(length);
  rock.name = "凌云隧道覆土";
  rock.userData.roofSurface = true;
  c.scene.add(rock);
}

function avenueTree(c: Campus, x: number, z: number, paint: boolean) {
  const side = Math.sign(x),
    lean = 0.2 + 0.49 * c.rnd(),
    h = 3.15 + c.rnd() * 0.96;
  c.solid(x, z, 0.4, 0.4, h);
  const { base } = c,
    foot = c.project(x, z);
  c.base = terrainHeight(foot.x, foot.z);
  function limb(
    u: number,
    y: number,
    v: number,
    dx: number,
    dy: number,
    dz: number,
    w: number,
    tint: string,
  ) {
    const len = Math.hypot(dx, dy, dz);
    c.add(
      post,
      u + dx / 2,
      y + dy / 2,
      v + dz / 2,
      w,
      len,
      w,
      tint,
      Math.atan2(dx, dz),
      0,
      Math.atan2(Math.hypot(dx, dz), dy),
    );
  }
  limb(x, -0.13, z, 0, 1.29, 0, 0.215, paint ? "#d3d0ba" : "#392f23");
  limb(x, 1.05, z, -side * lean, h - 1, 0, 0.193, "#45392d");
  const trunk = x - side * lean;
  for (let k = 0; k < 6; k++) {
    const a = k * 2.38 + x;
    const dx = 2.02 * Math.cos(a) - side * 0.84,
      dz = 1.5 * Math.sin(a);
    const dh = 2.47 + 0.92 * Math.cos(k + 0.35);
    limb(trunk, h - 0.28, z, dx, dh, dz, 0.115 - 0.009 * k, "#473b2d");
    for (const j of [-1, 1]) {
      const bx = dx * 0.54 + j * 0.55,
        bz = dz * 0.62 - j * 0.56;
      limb(trunk + dx, h + dh - 0.41, z + dz, bx, 1.3, bz, 0.054, "#3b3025");
      c.add(
        canopy,
        trunk + dx + bx,
        h + dh + 1,
        z + dz + bz,
        4.46,
        3.63,
        3.57,
        k % 2 ? "#325325" : "#406d39",
        a + j * 0.94,
      );
    }
  }
  c.base = base;
}

// Historic Lingyun Road panoramas show a rubble bank and drain covers
// at the south end, exposed rock and a tree avenue at the north end.
// Neither arch has a verified name board.
function mouth(g: Profile, c: Campus, r: Station, out: number) {
  const axis = Math.atan2(-r.nz, r.nx);
  c.place(r.x, r.z, axis);
  const end = extend(r, out * 0.52);
  const arch = (q: Station, i: number, rad: number) => {
    const x = -rad * Math.cos(shell(i)),
      h = spring + rad * Math.sin(shell(i));
    return at(q, x, h, (i * radius * Math.PI) / slices);
  };
  const wall = (u: number, y: number, d: number): Vertex => {
    const p = at(extend(r, out * d), u, y);
    p[3] = u;
    p[4] = y;
    return p;
  };
  for (let i = 0; i < slices; i++) {
    const a = arch(end, i, radius),
      b = arch(end, i + 1, radius);
    g.quad(4, arch(r, i, radius), a, b, arch(r, i + 1, radius));
    g.quad(4, a, arch(end, i, radius + 0.36), arch(end, i + 1, radius + 0.36), b);
    const foot = (k: number) =>
      wall(
        -(radius + 0.35) * Math.cos(shell(k)),
        spring + (radius + 0.35) * Math.sin(shell(k)),
        0.45,
      );
    const cap = (k: number) => wall(-(radius + 0.35) * Math.cos(shell(k)), 6.54, 0.45);
    g.quad(3, foot(i), foot(i + 1), cap(i + 1), cap(i));
  }
  for (const s of [-1, 1]) {
    const inner = s * radius,
      outer = s * (radius + 0.35);
    g.quad(
      4,
      wall(inner, -0.04, 0.52),
      wall(outer, -0.04, 0.52),
      wall(outer, spring, 0.52),
      wall(inner, spring, 0.52),
    );
    g.quad(
      4,
      wall(inner, -0.04, 0),
      wall(inner, spring, 0),
      wall(inner, spring, 0.52),
      wall(inner, -0.04, 0.52),
    );
    g.quad(
      3,
      wall(outer, -0.3, 0.45),
      wall(s * 8.35, -0.3, 0.45),
      wall(s * 8.35, 6.54, 0.45),
      wall(outer, 6.54, 0.45),
    );

    c.solid(s * (radius + 2.08), -0.17 * out, 4.16, 1.37, 6.5);
    const tip = extend(r, out * 3.45);
    g.quad(
      1,
      at(r, s * kerb, step),
      at(r, inner, step),
      at(tip, inner, 0.05),
      at(tip, s * kerb, 0.05),
    );
    for (const u of [s * kerb, inner])
      g.quad(6, at(r, u, -0.04), at(r, u, step), at(tip, u, 0.05), at(tip, u, -0.04));
    const middle = (s * (radius + kerb)) / 2;
    const top = floor(r, middle) + step;
    const bottom = floor(extend(r, out * 3.45), middle) + 0.045;
    walks(c).slope(
      c,
      middle,
      out > 0 ? 3.45 : 0,
      radius - kerb,
      3.45,
      out > 0 ? bottom : top,
      out * (bottom - top),
      0,
    );
    if (s < 0) avenueTree(c, s * 4.93, out * 1.64, out < 0);
    // Ivy on the retaining wings, clear of the soffit and both footpaths.
    for (let i = 4; i < 14; i++) {
      const y = 0.42 + 0.46 * i;
      const d = radius + 1.36 - 0.34 * Math.cos(i * 1.25 + s) + Math.min(0, 3.64 - y) * 0.57;
      c.add(
        canopy,
        s * d,
        y,
        0.78 * out,
        1.58 + 0.4 * Math.sin(i),
        1.14,
        0.71,
        i % 3 ? "#335622" : "#577635",
        i * 0.7,
      );
      c.add(
        canopy,
        s * (d + 1.77),
        y,
        0.82 * out,
        2.02,
        1.25,
        0.9,
        i % 2 ? "#375d29" : "#436e24",
        i * 0.41,
      );
    }
    if (s > 0) avenueTree(c, s * 4.86, out * 3.49, out < 0);
  }
  for (let k = -5; k <= 5; k++) {
    c.add(
      canopy,
      k * 1.58,
      7.33 + 0.52 * Math.sin(k * 2.29),
      0.9 * out,
      4.55,
      2.6,
      3.14,
      k % 2 ? "#34501c" : "#284827",
      0.42 * k,
    );
    c.add(
      canopy,
      k * 1.5,
      6.36 + 0.19 * Math.sin(k * 4),
      0.81 * out,
      2.84,
      1.41,
      2.64,
      k % 2 ? "#41682e" : "#35572b",
      0.78 * k,
    );
    c.add(
      canopy,
      k * 1.24,
      5.89 + 0.22 * Math.sin(0.9 * k),
      1.62 * out,
      1.87,
      0.84,
      1.35,
      k % 2 ? "#355d22" : "#395428",
      0.78 * k,
    );
  }
  const side = out > 0 ? road(127162282) : road(152575077).slice().reverse();
  const bend = new T.CatmullRomCurve3(side.slice(0, 5).map(([x, z]) => new T.Vector3(x, 0, z)));
  const length = bend.getLength();
  // Blend only the final bearing into the shared portal section.
  const approach = (d: number): Station => {
    const k = Math.min(1, d / 5);
    const p = extend(r, d * out),
      v = bend.getPointAt(d / length),
      q = bend.getTangentAt(d / length);
    const nx = r.nx + (q.z * out - r.nx) * k,
      nz = r.nz + (-q.x * out - r.nz) * k;
    const norm = Math.hypot(nx, nz);
    return {
      x: p.x + (v.x - p.x) * k,
      z: p.z + (v.z - p.z) * k,
      nx: nx / norm,
      nz: nz / norm,
      s: p.s,
    };
  };
  for (let j = 0; j < 32; j++) roadbed(g, approach(j), approach(j + 1), false, j >= 3);
  const flank = (d: number, h: number, green = false): Vertex => {
    const a = approach(d);
    const rough = out < 0 ? 0.36 * Math.sin(d * 2 + h) + 0.21 * Math.cos(d * 0.71 - h) : 0;
    const taper = Math.min(1, (lengthCut - d) / 5);
    const u = green ? -4.34 - h * 1.18 : 4.99 + (out > 0 ? 0.29 : 0.54) * h + rough;
    const rise = out < 0 && !green ? 1.47 + 0.29 * Math.cos(d * 0.21) : 1;
    const v = at(a, u, (h + 0.33) * taper * rise - 0.33);
    v[3] = d;
    v[4] = h * taper;
    return v;
  };
  const lengthCut = out > 0 ? 27 : 31;
  const back = (v: Vertex): Vertex => [v[0], terrainHeight(v[0], v[2]) - 0.38, v[2], v[3], -0.38];
  for (let j = 0; j < lengthCut; j++) {
    for (let i = 0; i < 6; i++) {
      const y = i - 0.3;
      g.quad(out > 0 ? 5 : 8, flank(j, y), flank(j + 1, y), flank(j + 1, y + 1), flank(j, y + 1));
    }
    g.quad(
      9,
      flank(j, -0.2, true),
      flank(j + 1, -0.2, true),
      flank(j + 1, 5.4, true),
      flank(j, 5.4, true),
    );
    for (const grass of [true, false]) {
      const a = flank(j, grass ? 5.4 : 5.7, grass),
        b = flank(j + 1, grass ? 5.4 : 5.7, grass);
      g.quad(grass ? 9 : 8, a, b, back(b), back(a));
    }
    const a = approach(j + 0.5);
    c.place(a.x, a.z, Math.atan2(-a.nz, a.nx));
    const fade = Math.min(1, (lengthCut - j - 0.5) / 5);
    c.solid(5.91, 0, 1.89, 1.42, 5.4 * fade);
    c.solid(-7.57, 0, 6.41, 1.42, 5.3 * fade);
    if (j % 2 === 0) {
      const [x, y, z] = flank(j + 0.5, 5.7);
      const height = y - terrainHeight(x, z);
      c.add(
        canopy,
        out < 0 ? 7.48 : 6.63,
        height + 0.43,
        0,
        4.94,
        2.66,
        4.55,
        j % 4 ? "#475f29" : "#335626",
        0.54 * j,
      );
      c.add(
        canopy,
        out < 0 ? 8.09 : 6.94,
        height + 0.91,
        0,
        5.83,
        3.61,
        4.55,
        "#425f2e",
        0.7 * j + 1.8,
      );
    }
    if (j % 6 === 1 && j >= 6) {
      avenueTree(c, -4.94 - 0.35 * Math.sin(j), 0, out < 0);
      if (out < 0) avenueTree(c, 4.31, 0.25, true);
    }
    if (j % 2 === 1) {
      c.add(canopy, -6.7, 5.34 * fade, 0, 6.13, 4.19, 3.26, j % 4 ? "#395627" : "#416938", 0.7 * j);
      c.add(
        canopy,
        -4.55,
        0.28 * fade,
        0,
        3.75,
        0.94,
        1.92,
        j % 3 ? "#4f722f" : "#446328",
        0.9 * j,
      );
      c.add(
        canopy,
        -8.2,
        3.34 * fade,
        0,
        4.98,
        3.51,
        3.86,
        j % 3 ? "#315324" : "#4e7436",
        0.93 * j,
      );
    }
  }
}

export function lingyunTunnel(c: Campus) {
  const stations = lingyunStations(),
    last = stations.at(-1)!;
  const saved = c.game.obstacles.length;
  const g = lining(),
    { base, lot, seed, ox, oz, axis } = c;
  c.base = undefined;
  c.lot = c.scene.userData.recordLot ? "凌云隧道" : "";
  c.seed = 152575078;
  for (let k = 1; k < stations.length; k++) bay(g, c, stations[k - 1]!, stations[k]!);
  for (let k = 0; k < 14; k++) {
    const distance = ((k + 0.5) * last.s) / 14;
    const start = stations.find((r) => r.s >= distance)!;
    const r = extend(start, distance - start.s);
    c.place(r.x, r.z, Math.atan2(-r.nz, r.nx));
    for (const sign of [-1, 1]) {
      c.box(sign * 3.06, 3.33, 0, 0.16, 0.105, 0.14, "#353434", 0, -sign * 0.68);
      c.box(sign * 2.97, 3.21, 0, 0.15, 0.072, 0.32, "#797468", 0, -sign * 0.63);
      c.box(sign * 2.95, 3.17, 0, 0.092, 0.02, 0.27, "#fbebc0", 0, -sign * 0.63);
    }
  }
  mouth(g, c, stations[0]!, -1);
  mouth(g, c, last, 1);
  if (!c.scene.userData.recordLot) {
    c.scene.add(g.build(last.s));
    overburden(c, stations);
  }
  c.markMovedObstacles(saved);
  c.base = base;
  c.lot = lot;
  c.seed = seed;
  c.place(ox, oz, axis);
}
