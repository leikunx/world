import * as T from "three";
import { enamel } from "./details";

export type Point3 = [x: number, y: number, z: number];
export const mix = (a: number, b: number, t: number) => a + t * (b - a);
export const blend = (a: Point3, b: Point3, t: number): Point3 => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
export const ink = 0x101621,
  rubber = 0x222832,
  steel = 0xbcc7ce;
export const sides = [-1, 1] as const;

// One indexed surface per finish. Grid boundaries keep hard creases, sharing
// vertices inside each panel for continuous normals across curved bodywork.
export class Surface {
  private xyz: number[] = [];
  private rgb: number[] = [];
  private indices: number[] = [];
  private tint = new T.Color();
  grid(
    color: number,
    columns: number,
    rows: number,
    at: (u: number, v: number, i: number, j: number) => Point3,
  ) {
    this.tint.setHex(color);
    const start = this.xyz.length / 3;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const [x, y, z] = at(i / columns, j / rows, i, j);
        this.xyz.push(x, y, z);
        this.rgb.push(this.tint.r, this.tint.g, this.tint.b);
        if (!i || !j) continue;
        const d = start + j * (columns + 1) + i;
        const a = d - columns - 2;
        this.indices.push(a, a + 1, d - 1, d - 1, a + 1, d);
      }
    }
  }
  quad(color: number, a: Point3, b: Point3, c: Point3, d: Point3) {
    this.grid(color, 1, 1, (_, __, i, j) => (j ? (i ? c : d) : i ? b : a));
  }
  // Beams and badges have end caps. A projected reference vector gives a
  // stable section even for upright pillars or fore-aft mouldings.
  beam(color: number, a: Point3, b: Point3, width: number, depth = width) {
    const delta = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const across = Math.abs(delta.y) > 0.96 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0);
    across.cross(delta).normalize();
    const up = delta
      .clone()
      .cross(across)
      .multiplyScalar(depth / 2);
    across.multiplyScalar(width / 2);
    const point = (base: Point3, x: number, y: number): Point3 => [
      base[0] + x * across.x + y * up.x,
      base[1] + x * across.y + y * up.y,
      base[2] + x * across.z + y * up.z,
    ];
    const corners = (p: Point3) =>
      [point(p, -1, -1), point(p, 1, -1), point(p, 1, 1), point(p, -1, 1)] as const;
    const lo = corners(a),
      hi = corners(b);
    this.quad(color, ...lo);
    this.quad(color, ...hi);
    for (let i = 0; i < 4; i++) {
      const n = (i + 1) % 4;
      this.quad(color, lo[i]!, lo[n]!, hi[n]!, hi[i]!);
    }
  }
  oval(color: number, [x, y, z]: Point3, rx: number, ry: number, rz: number) {
    this.grid(color, 12, 6, (u, v) => {
      const a = u * Math.PI * 2,
        b = (v - 0.5) * Math.PI,
        r = Math.cos(b);
      return [x + rx * Math.cos(a) * r, y + ry * Math.sin(b), z + rz * Math.sin(a) * r];
    });
  }
  geometry() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  mesh(parent: T.Group, name: string, mat: T.Material) {
    mat.side = T.DoubleSide;
    const m = new T.Mesh(this.geometry(), mat);
    m.name = name;
    m.castShadow = m.receiveShadow = mat instanceof T.MeshPhongMaterial;
    parent.add(m);
  }
}

export function bodyPanels() {
  const paint = new Surface(),
    glass = new Surface(),
    metal = new Surface();
  const lights = new Surface(),
    stop = new Surface();
  function finish(parent: T.Group) {
    const finish = new T.MeshPhongMaterial({ vertexColors: true });
    const windows = new T.MeshPhongMaterial({ vertexColors: true });
    enamel(finish, false);
    enamel(windows, true);
    paint.mesh(parent, "Coachwork", finish);
    glass.mesh(parent, "Glazing", windows);
    metal.mesh(
      parent,
      "Inlays and trim",
      new T.MeshPhongMaterial({ vertexColors: true, specular: 0x50565f, shininess: 65 }),
    );
    lights.mesh(
      parent,
      "Running lights",
      new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    );
    const brakes = new T.MeshBasicMaterial({
      vertexColors: true,
      color: 0xbd101b,
      toneMapped: false,
    });
    stop.mesh(parent, "Stop lights", brakes);
    return (on: boolean) => {
      brakes.color.setHex(on ? 0xff5240 : 0xbd101b);
    };
  }
  return { paint, glass, metal, lights, stop, finish };
}
export type Panels = ReturnType<typeof bodyPanels>;
