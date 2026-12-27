import { map, span } from "./geography";
import { floodlights } from "./dusk-floodlights";
import * as T from "three";
import { type Campus, post, disk } from "./campus";
import { between, crownStart, sailCourses, sailRing, sails as towers } from "./sail-profile";
import { studyLight } from "./light-study";
import { branch } from "./postcard-garden";
import { terrainHeight } from "./relief";

type Point = [number, number, number];

// Emit only from selected panes. Avoid hundreds of real-time point lights.
// The sky controls them in the viewfinder, reflections and free exploration.
class Glazing {
  private points: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  constructor(private campus: Campus) {}

  quad(a: Point, b: Point, c: Point, d: Point, color: T.Color) {
    const i = this.points.length / 3;
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    for (const [x, y, z] of [a, b, c, d]) {
      const p = this.campus.project(x, z);
      this.points.push(p.x, y + (this.campus.base ?? terrainHeight(p.x, p.z)), p.z);
      this.colors.push(color.r, color.g, color.b);
    }
  }

  pane(x: number, y: number, z: number, w: number, h: number, color: T.Color) {
    this.quad(
      [x - w / 2, y - h / 2, z],
      [x + w / 2, y - h / 2, z],
      [x + w / 2, y + h / 2, z],
      [x - w / 2, y + h / 2, z],
      color,
    );
  }

  // A strip of light grazing the stone fades both along and across the
  // pier. Vertex colours follow the existing ledges and window recesses.
  wash(x: number, z: number, width: number, rows: [number, number][]) {
    const tint = new T.Color("#ffd398");
    const sides = [0, 0.73, 1, 0.73, 0];
    const stride = sides.length;
    for (const [j, [y, power]] of rows.entries()) {
      for (const [i, weight] of sides.entries()) {
        const at = this.campus.project(x + width * (i / 4 - 0.5), z);
        const k = this.points.length / 3;
        this.points.push(at.x, y + this.campus.base!, at.z);
        const light = power * weight;
        this.colors.push(tint.r * light, tint.g * light, tint.b * light);
        if (i && j) this.indices.push(k - stride - 1, k - stride, k, k - stride - 1, k, k - 1);
      }
    }
  }

  finish(spill = false) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(this.points, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    const mat = new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      fog: false,
    });
    if (spill) mat.blending = T.AdditiveBlending;
    mat.forceSinglePass = true;
    mat.onBeforeRender = () => {
      mat.opacity = 0.79 * studyLight.amberWeight.value + 0.91 * studyLight.nightWeight.value;
    };
    this.campus.scene.add(new T.Mesh(geometry, mat));
  }
}

// The bright horizontal bands follow the actual inclined crown. Below
// them, separate illuminated rooms leave the blue facade visible at night.
function sails(c: Campus) {
  const windows = new Glazing(c);
  const rim = new T.Color("#fff9ea").multiplyScalar(1.85);
  const pale = new T.Color("#bae3ff"),
    warm = new T.Color("#ffd399"),
    cool = new T.Color("#cee6fb");
  const glass = new T.Color(),
    shade = new T.Color("#102345"),
    sky = new T.Color("#44658c");
  const rimLight = new T.Color("#947080");
  for (const tower of towers) {
    c.place(tower.x, tower.z);
    c.base = terrainHeight(tower.x, tower.z);
    let low = sailRing(tower, 5, 0.19);
    for (let i = 5; i < sailCourses; i++) {
      const hi = sailRing(tower, i + 1, 0.19);
      // Preserve the random sequence for neighbouring landmark lights.
      const samples = Array.from({ length: 24 }, () => c.rnd());
      for (let j = 0; j < low.length; j++) {
        const k = (j + 1) % low.length;
        const a = low[j]!,
          b = low[k]!,
          u = hi[j]!,
          v = hi[k]!;
        const at = (x: number, y: number) => between(between(a, b, x), between(u, v, x), y);
        const pane = (l: number, r: number, d: number, t: number, color: T.Color) => {
          windows.quad(at(l, d), at(r, d), at(r, t), at(l, t), color);
        };
        // The two curved façades catch different parts of the west sky.
        // Keep the seeded pattern of occupied rooms independent of this tint.
        const dx = b[0] - a[0],
          dz = b[2] - a[2];
        const incidence = Math.abs((0.899 * dz + 0.438 * dx) / Math.hypot(dx, dz));
        glass.copy(shade).lerp(sky, (0.38 * i) / sailCourses + 0.31 * incidence);
        glass.lerp(rimLight, 0.37 * incidence ** 8);
        const value = samples[j]!;
        if (i >= crownStart) {
          pane(0, 1, 0, 0.59, glass);
          pane(0, 1, 0.59, 1, rim);
        } else {
          const belt = i === 24 || i === 42;
          const occupied = value > (belt ? 0.5 : 0.931);
          if (occupied) pane(0.24, 0.67, 0.2, 0.7, value > 0.94 || belt ? warm : cool);
          else pane(0.038, 0.994, 0.06, 0.94, glass);
          if (belt || i % 11 === 0) pane(0, 1, 0.93, 1, belt ? warm : pale);
        }
        // A full-height seam near each of the three corners is visible
        // from the stadium, the sea and the opposite shore.
        if (
          j === (tower.id === 564921672 ? 3 : 1) ||
          j === Math.round(low.length / 3) ||
          j === Math.round((low.length * 2) / 3)
        ) {
          const width = Math.min(0.84, 1.21 / Math.hypot(a[0] - b[0], a[2] - b[2]));
          pane(0, width, 0, 1, pale);
        }
      }
      low = hi;
    }
  }
  windows.finish();
}

// Clipped corners, tile ridges and a small raised metal frame on the red
// hip roof. The four corner turrets below it share the same eave profile.
function crown(c: Campus) {
  const sill = "#d1c2ad",
    frame = "#566765";
  c.place(-757, -337, 1.16);
  c.add(disk, 0, 85.19, 0, 2.11, 0.25, 2.11, frame);
  c.add(post, 0, 86.51, 0, 0.09, 4.91, 0.09, frame);
  for (let face = 0; face < 4; face++) {
    c.place(-757, -337, 1.16 + (face * Math.PI) / 2);
    branch(c, 13.72, 78.03, 13.72, -9.32, 6.36, -9.32, 0.178, "#ab5136");
    c.box(0, 77.71, 13.84, 27.92, 0.135, 0.31, "#8b5744");
    c.box(0, 84.85, 2.76, 5.98, 0.47, 0.48, frame);
    branch(c, 2.74, 84.97, 2.79, 1.41, 0.74, 1.33, 0.16, frame);
    branch(c, 0, 85.06, 2.79, 0, 1.71, -2.69, 0.08, frame);
    c.box(0, 77.3, 13.36, 26.61, 0.14, 0.72, sill);
    c.box(12.31, 69.36, 15.73, 7.19, 0.26, 0.33, sill);
    c.box(12.31, 69.15, 15.57, 6.98, 0.16, 0.33, "#995643");
    for (const side of [-1, 1]) {
      c.box(12.31 + side * 2.22, 66.58, 15.31, 0.23, 4.91, 0.21, sill);
      for (let j = 0; j < 4; j++) {
        const x = side * (4.79 + j * 0.84);
        c.box(x, 73.1, 14.29, 0.29, 0.46, 0.77, "#5a5a50");
        c.box(x, 72.62, 14.37, 0.43, 0.15, 0.81, sill);
      }
    }
  }
}

function songen(c: Campus) {
  const outline = map.buildings.find(([id]) => id === 156122776)![2];
  const { x, z } = span(outline);
  c.base = terrainHeight(x, z);
  crown(c);
  const windows = new Glazing(c);
  const lighting = new Glazing(c);
  const lower = new T.Color("#1b3543"),
    upper = new T.Color("#4e858b");
  const glass = new T.Color();
  const warm = new T.Color("#f2c18b"),
    cool = new T.Color("#aec8cd");
  for (let face = 0; face < 4; face++) {
    c.place(-757, -337, 1.16 + (face * Math.PI) / 2);
    // Soft uplight on the two limestone piers and under the red eaves.
    // Keep it behind the existing projecting sills and narrow side windows.
    for (const side of [-1, 1]) {
      for (const offset of [-1.65, 1.65])
        lighting.wash(side * 12.13 + offset, 15.706, 2.83, [
          [16, 0.32],
          [20, 0.21],
          [36, 0.065],
          [53, 0.105],
          [61.8, 0.279],
          [62.96, 0.12],
        ]);
      lighting.wash(side * 12.31, 15.265, 5.45, [
        [64, 0.28],
        [66, 0.093],
        [69, 0.26],
      ]);
    }
    lighting.wash(0, 14.06, 27.63, [
      [71.58, 0.14],
      [73.75, 0.055],
      [75.05, 0.245],
    ]);
    for (let j = 0; j < 10; j++) {
      const y = 17.76 + 3.86 * j;
      glass.copy(lower).lerp(upper, 0.41 + 0.047 * j);
      windows.pane(0, y, 14.714, 2.53, 2.03, glass);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const roll = c.rnd();
          glass.copy(lower).lerp(upper, 0.06 * j + 0.24 * roll);
          const x = s * (2.16 + i * 1.51);
          windows.pane(x, y, 14.573, 1.24, 2.04, roll < 0.79 ? glass : roll > 0.898 ? cool : warm);
        }
        if (c.rnd() > 0.82) windows.pane(s * 12.15, y, 15.794, 0.77, 1.23, warm);
      }
    }
    for (let i = -6; i <= 6; i++) {
      if (c.rnd() > 0.72) windows.pane(i * 1.51, 76.36, 10.68, 0.82, 1.44, warm);
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        windows.pane(side * (4.49 + 1.33 * i), 66.45, 14.105, 1.22, 1.57, i % 3 ? warm : cool);
      }
    }
  }
  windows.finish();
  lighting.finish(true);
  floodlights(c, c.base);
}

export function skyline(c: Campus) {
  sails(c);
  songen(c);

  c.base = undefined;
  c.place();
}
