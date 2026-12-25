// A single draw for the white parapets, bridge lighting and shaped piers.
// The lamp positions below also drive water reflection. No point lights
// are attached to the scene and no second rendering of campus is needed.
import * as T from "three";
import { studyLight } from "./light-study";
import { yanwuSection as main, lookoutSection as walk } from "./seaside-sections";

type Point = [number, number, number];
type Line = [Point, Point];
const stone = new T.Color("#d4d6ca"),
  white = new T.Color("#eff4f0"),
  stain = new T.Color("#545d58"),
  silver = new T.Color("#777875");
const shifted = ([x, y, z]: Point, dy: number): Point => [x, y + dy, z];

export class BridgeIllumination {
  private xyz: number[] = [];
  private rgb: number[] = [];
  private output: number[] = [];
  private indices: number[] = [];
  private lamps: Line[] = [];

  private vertex(p: Point, color: T.Color, emission: number) {
    this.xyz.push(...p);
    this.rgb.push(color.r, color.g, color.b);
    this.output.push(emission);
  }
  private face(a: Point, b: Point, c: Point, d: Point, color: T.Color, intensity: number) {
    const n = this.output.length;
    for (const p of [a, b, c, d]) this.vertex(p, color, intensity);
    this.indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  private bar(a: Point, b: Point, h: number, depth: number, intensity: number, color = white) {
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      k = depth / 2 / Math.hypot(dx, dz);
    const side = (p: Point, s: number): Point => [p[0] - dz * k * s, p[1], p[2] + dx * k * s];
    const p = side(a, -1),
      q = side(b, -1),
      r = side(a, 1),
      s = side(b, 1);
    const u = shifted(p, h),
      v = shifted(q, h),
      w = shifted(r, h),
      x = shifted(s, h);
    this.face(q, p, v, u, color, intensity);
    this.face(r, s, w, x, color, intensity);
    this.face(u, w, v, x, color, intensity);
    this.face(p, q, r, s, color, intensity);
  }

  // Measure along the actual outside edge, including the descending on-ramps.
  edge(a: Point, b: Point, kind: "main" | "ramp" | "walk") {
    const foot = kind === "walk",
      high = kind === "main";
    const low = foot ? -0.21 : -0.24;
    this.bar(shifted(a, low), shifted(b, low), foot ? 0.138 : 0.194, 0.228, 5.8);
    this.lamps.push([a, b]);
    const rail = foot ? walk.rail : main.rail;
    const offset = foot ? 0.26 : high ? 0.19 : 0.67;
    const h = rail - 0.11;
    if (high) this.bar(a, b, offset, 0.276, 0.16, stone);
    if (!foot) this.bar(shifted(a, h), shifted(b, h), 0.11, 0.157, 1.06);
    if (high) this.bar(shifted(a, 0.528), shifted(b, 0.528), 0.059, 0.063, 0.33);
    if (foot) {
      for (const y of [0.38, 0.568, 0.756])
        this.bar(shifted(a, y), shifted(b, y), 0.041, 0.044, 0.13, silver);
      return;
    }
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      d = Math.hypot(dx, dz);
    const n = Math.ceil(d / 2.22);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n,
        x = a[0] + dx * t,
        y = a[1] + (b[1] - a[1]) * t + offset,
        z = a[2] + dz * t;
      const s = 0.059 / d;
      this.bar([x - dx * s, y, z - dz * s], [x + dx * s, y, z + dz * s], h - offset, 0.11, 0.34);
    }
  }
  girder(a: (side: number, y: number) => Point, b: typeof a, half: number, top: number) {
    const base = top - main.thickness;
    // Select the coffer outline from a section across the two-lane girder.
    // A fine recess on each side breaks the flat underside at night.
    const width = half - 0.63;
    this.face(a(-half, top), a(half, top), b(-half, top), b(half, top), stone, 0.046);
    for (const sign of [-1, 1]) {
      const section = [
        [half, top],
        [half, top - 0.34],
        [half - 0.082, top - 0.465],
        [width, base + 0.087],
        [width - 0.085, base],
        [2.4, base],
        [2.36, base + 0.033],
        [2.28, base + 0.033],
        [2.24, base],
        [0, base],
      ] as const;
      const energy = [0.66, 0.39, 0.255, 0.2, 0.146, 0.092, 0.079, 0.092, 0.185];
      for (let i = 0; i < section.length - 1; i++) {
        const [x, y] = section[i]!,
          [u, v] = section[i + 1]!;
        this.face(
          a(sign * x, y),
          a(sign * u, v),
          b(sign * x, y),
          b(sign * u, v),
          stone,
          energy[i]!,
        );
      }
    }
  }
  soffit(a: Point, b: Point, c: Point, d: Point) {
    this.face(a, b, c, d, stone, 0.166);
  }
  mast(x: number, y: number, z: number, dx: number, dz: number) {
    this.bar([x - 0.065, y, z], [x + 0.065, y, z], 5.41, 0.13, 0.09, stone);
    this.bar([x, y + 5.33, z], [x + dx, y + 5.33, z + dz], 0.17, 0.37, 4.1);
  }

  pier(x: number, z: number, ceiling: number, kind: "main" | "ramp" | "walk", base = -0.64) {
    if (ceiling <= base + 0.1) return;
    const foot = kind === "walk",
      narrow = kind === "ramp";
    const r = foot ? walk.column : narrow ? 0.86 : main.column,
      flare = foot ? 0 : Math.min((ceiling - base) * 0.31, main.flare),
      shoulder = ceiling - flare;
    const seg = foot ? 10 : 16;
    const ring = (level: number, radius: number, tint: T.Color, light: number, lobes = 0) => {
      const n = this.output.length;
      for (let i = 0; i < seg; i++) {
        const a = (Math.PI * 2 * i) / seg;
        this.vertex(
          [x + Math.sin(a) * radius, level, z + Math.cos(a) * radius],
          tint,
          light + lobes * Math.pow(Math.cos(2 * a), 4),
        );
      }
      return n;
    };
    const join = (lo: number, hi: number) => {
      for (let i = 0; i < seg; i++) {
        const j = (i + 1) % seg;
        this.indices.push(lo + i, lo + j, hi + i, hi + i, lo + j, hi + j);
      }
    };
    const cuff = Math.min(main.cuff, shoulder - 0.08);
    if (base < cuff) join(ring(base, r + 0.014, stain, 0.004), ring(cuff, r + 0.014, stain, 0.014));
    const y = Math.max(cuff, base);
    const shaft = ring(y, r, stone, 0.028);
    if (foot) {
      join(shaft, ring(ceiling, r, stone, 0.33));
      return;
    }
    const band = ring(y + 0.78 * (shoulder - y), r, stone, 0.12);
    join(shaft, band);
    let below = ring(shoulder, r, stone, 0.27, 0.36);
    join(band, below);
    // Bell-shaped transition. Keep the wash brightest over the four
    // little uplights, fading across the underside of the box girder.
    for (const [lift, radius, light, glow] of [
      [0.52, 1.13, 0.77, 1.16],
      [1.05, 1.24, 0.73, 0.78],
      [1.61, 1.46, 0.62, 0.43],
      [2.14, 1.79, 0.54, 0.23],
      [2.58, 2.18, 0.45, 0.13],
      [main.flare, main.radius, 0.37, 0.06],
    ] as const) {
      const next = ring(
        shoulder + (flare * lift) / main.flare,
        (radius * r) / main.column,
        stone,
        light,
        glow,
      );
      join(below, next);
      below = next;
    }
    join(
      ring(shoulder + 0.057, r + 0.05, silver, 0.06),
      ring(shoulder + 0.15, r + 0.05, silver, 0.06),
    );
    for (let i = 0; i < 4; i++) {
      const t = (i * Math.PI) / 2,
        u = x + (r + 0.07) * Math.sin(t),
        v = z + (r + 0.07) * Math.cos(t);
      this.bar([u - 0.145, shoulder + 0.06, v], [u + 0.145, shoulder + 0.06, v], 0.16, 0.28, 6.8);
    }
    const p: Point = [x, shoulder, z];
    this.lamps.push([p, p]);
  }

  finish(scene: T.Scene) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3));
    geometry.setAttribute("radiance", new T.Float32BufferAttribute(this.output, 1));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.nightWeight = studyLight.nightWeight;
      shader.vertexShader =
        "attribute float radiance; varying float bridgeLight;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nbridgeLight=radiance;",
        );
      shader.fragmentShader =
        "uniform float nightWeight; varying float bridgeLight;\n" +
        shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          "totalEmissiveRadiance+=nightWeight*bridgeLight*vec3(0.79,0.99,0.94);",
        );
    };
    const mesh = new T.Mesh(geometry, material);
    mesh.name = "演武大桥 · 桥墩、护栏与夜景灯";
    mesh.castShadow = mesh.receiveShadow = true;
    const lines = this.lamps;
    let lightMap: T.DataTexture | undefined;
    mesh.userData.bridgeLamps = () => (lightMap ??= bridgeLightMap(lines));
    material.addEventListener("dispose", () => lightMap?.dispose());
    scene.add(mesh);
    return mesh;
  }
}

// Lamp footprints at a metre per pixel, built only on the first night.
// R = upper rails, G = uplights on the columns, B = low rail. A is the
// broader scattered light under the bridge. Stamp with max, not addition,
// so two pieces that meet at a joint do not make a hot spot.
export function bridgeLightMap(lines: Line[]) {
  const w = 1664,
    h = 704;
  const pixels = new Uint8Array(w * h * 4);
  for (const [a, b] of lines) {
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      len = Math.hypot(dx, dz);
    const column = len === 0,
      chan = column ? 1 : a[1] < 7.5 ? 2 : 0;
    const steps = Math.ceil(len / 1.65);
    for (let k = 0; k <= steps; k++) {
      const t = steps ? k / steps : 0,
        cx = a[0] + dx * t + 1920,
        cy = a[2] + dz * t + 320;
      const r = column ? 16 : 13;
      for (let y = Math.max(1, Math.floor(cy - r)); y <= Math.min(h - 2, cy + r); y++)
        for (let x = Math.max(1, Math.floor(cx - r)); x <= Math.min(w - 2, cx + r); x++) {
          const d = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2;
          if (d >= r * r) continue;
          const index = (y * w + x) * 4;
          const inner = Math.max(0, 1 - d / (column ? 24 : 11));
          pixels[index + chan] = Math.max(pixels[index + chan]!, Math.round(inner * inner * 255));
          pixels[index + 3] = Math.max(
            pixels[index + 3]!,
            Math.round((1 - d / (r * r)) ** 3 * 255),
          );
        }
    }
  }
  const map = new T.DataTexture(pixels, w, h);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
