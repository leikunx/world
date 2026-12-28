import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const width = 0.43;
const depth = 0.32;
const radius = 0.025;
export const furongTraySpoon = "furong-meal-spoon";

const material = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
let filled: T.BufferGeometry | undefined;
let empty: T.BufferGeometry | undefined;
let spoonGeometry: T.BufferGeometry | undefined;

function prepare(parts: readonly (readonly [T.BufferGeometry, string])[]) {
  const color = new T.Color();
  const geometries = parts.map(([geometry, tint]) => {
    color.set(tint);
    const count = geometry.getAttribute("position").count;
    if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, index) => index));
    geometry.deleteAttribute("uv");
    const colors = new Float32Array(count * 3);
    // Bake the tiled hall’s warm ceiling light into the small props. A local
    // point light would otherwise recompile all the campus lighting materials.
    const normal = geometry.getAttribute("normal");
    for (let i = 0; i < count; i++) {
      const incidence = normal.getY(i) * 0.84 - normal.getX(i) * 0.38 + normal.getZ(i) * 0.38;
      const light = 0.24 + 0.63 * Math.max(0, incidence);
      colors[i * 3] = color.r * light;
      colors[i * 3 + 1] = color.g * light * 0.89;
      colors[i * 3 + 2] = color.b * light * 0.73;
    }
    geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
    return geometry;
  });
  const combined = mergeGeometries(geometries)!;
  for (const geometry of geometries) geometry.dispose();
  combined.computeBoundingSphere();
  return combined;
}

function outline<TPath extends T.Path>(path: TPath, w: number, d: number, r: number) {
  const x = w / 2;
  const z = d / 2;
  path.moveTo(-x + r, -z);
  path.lineTo(x - r, -z);
  path.quadraticCurveTo(x, -z, x, -z + r);
  path.lineTo(x, z - r);
  path.quadraticCurveTo(x, z, x - r, z);
  path.lineTo(-x + r, z);
  path.quadraticCurveTo(-x, z, -x, z - r);
  path.lineTo(-x, -z + r);
  path.quadraticCurveTo(-x, -z, -x + r, -z);
  return path;
}

function extrude(shape: T.Shape, height: number, y = 0) {
  return new T.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 5 })
    .rotateX(-Math.PI / 2)
    .translate(0, y, 0);
}

function trayGeometry(eaten: boolean) {
  const rim = outline(new T.Shape(), width, depth, radius);
  rim.holes.push(outline(new T.Path(), width - 0.022, depth - 0.022, radius - 0.008));
  const parts: [T.BufferGeometry, string][] = [
    [extrude(outline(new T.Shape(), width, depth, radius), 0.013), "#2f4e40"],
    [extrude(rim, 0.012, 0.013), "#537567"],
  ];
  for (const [x, z, r] of [
    [-0.088, -0.031, 0.087],
    [0.086, -0.063, 0.064],
    [0.097, 0.058, 0.048],
  ]) {
    const profile = [
      [0, 0],
      [0.66, 0],
      [1, 0.026],
      [0.95, 0.027],
      [0.63, 0.006],
      [0, 0.006],
    ];
    const bowl = new T.LatheGeometry(
      profile.map(([u, y]) => new T.Vector2(u! * r!, y)),
      24,
    );
    parts.push([bowl.translate(x!, 0.013, z!), "#e1dbce"]);
  }
  if (!eaten) {
    parts.push([
      new T.SphereGeometry(1, 18, 10).scale(0.071, 0.038, 0.063).translate(-0.088, 0.043, -0.031),
      "#efe1be",
    ]);
    for (let index = 0; index < 18; index++) {
      const angle = index * 2.4;
      const offset = Math.sqrt(index / 18);
      parts.push([
        new T.IcosahedronGeometry(1, 0)
          .scale(0.008, 0.004, 0.005)
          .rotateY(angle)
          .translate(
            -0.088 + 0.065 * offset * Math.cos(angle),
            0.043 + 0.036 * Math.sqrt(1 - offset * offset),
            -0.031 + 0.058 * offset * Math.sin(angle),
          ),
        index % 3 ? "#fff1cc" : "#e2d2ad",
      ]);
    }
    for (let index = 0; index < 7; index++) {
      const angle = index * 2.4;
      const offset = 0.012 + 0.004 * index;
      parts.push([
        new T.BoxGeometry(0.032, 0.024, 0.026)
          .rotateY(angle)
          .translate(
            0.086 + offset * Math.cos(angle),
            0.043 + 0.004 * Math.sin(index),
            -0.063 + offset * Math.sin(angle),
          ),
        index % 2 ? "#9a592e" : "#764423",
      ]);
    }
    for (let index = 0; index < 9; index++) {
      const angle = index * 2.4;
      const offset = 0.007 + 0.003 * index;
      parts.push([
        new T.SphereGeometry(1, 8, 5)
          .scale(0.018, 0.007, 0.009)
          .rotateY(angle)
          .translate(
            0.097 + offset * Math.cos(angle),
            0.037 + 0.003 * Math.cos(index),
            0.058 + offset * Math.sin(angle),
          ),
        index % 2 ? "#659941" : "#496b31",
      ]);
    }
  }
  return prepare(parts);
}

// Both staged and carried trays share the same baked meal and movable spoon.
export function createFurongTray() {
  const mesh = new T.Group();
  mesh.name = "furong-meal-tray";
  const tray = new T.Mesh((filled ??= trayGeometry(false)), material);
  const spoon = new T.Mesh(
    (spoonGeometry ??= prepare([
      [
        new T.CylinderGeometry(0.004, 0.0048, 0.113, 8).rotateX(Math.PI / 2).translate(0, 0, 0.03),
        "#9aafae",
      ],
      [new T.SphereGeometry(1, 14, 8).scale(0.015, 0.005, 0.027).translate(0, 0, 0.105), "#c1cfca"],
    ])),
    material,
  );
  spoon.name = furongTraySpoon;
  spoon.position.set(0.116, 0.032, 0.131);
  spoon.rotation.y = -Math.PI / 2;
  mesh.add(tray, spoon);
  return {
    mesh,
    portion(eaten: boolean) {
      tray.geometry = eaten ? (empty ??= trayGeometry(true)) : filled!;
    },
  };
}
