import * as T from "three";
import { chemistryFoliageMaterial } from "./chemistry-foliage";
import { distantShapes } from "./detail-shapes";
import { frond, leafMaterial } from "./plants";

let detailedFrond: T.BufferGeometry | undefined;

export function chemistryPalmFrond() {
  return (detailedFrond ??= makeFrond());
}

function makeFrond() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const arch = (t: number) => t * (3.85 - 4.35 * t);
  function vertex(x: number, y: number, z: number, shade: number, yellow = 1) {
    positions.push(x, y, z);
    colors.push(shade * yellow, shade, shade / yellow);
  }

  // Taper the rachis from the crown to the tip, with a raised upper edge.
  const sections = 12;
  for (let i = 0; i <= sections; i++) {
    const t = i / sections;
    const radius = 0.029 * (1 - 0.91 * t);
    const y = arch(t),
      z = 4 * t;
    vertex(-radius, y - radius * 0.28, z, 0.72, 1.13);
    vertex(0, y + radius * 0.57, z, 1.14, 1.18);
    vertex(radius, y - radius * 0.28, z, 0.78, 1.13);
    if (!i) continue;
    for (let j = 0; j < 3; j++) {
      const a = (i - 1) * 3 + j;
      const b = (i - 1) * 3 + ((j + 1) % 3);
      indices.push(a, a + 3, b, b, a + 3, b + 3);
    }
  }

  // Offset the two rows of pinnae slightly. Every leaflet grows from the
  // rachis, arches along a narrow midrib and has a curved, tapered blade.
  const count = 27;
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const t = 0.04 + (0.91 * (i + (side === -1 ? 0.2 : 0.51))) / count;
      const section = Math.floor(t * sections);
      const y = T.MathUtils.lerp(
        arch(section / sections),
        arch((section + 1) / sections),
        t * sections - section,
      );
      const z = 4 * t;
      const spread = Math.pow(Math.sin(Math.PI * (t * 0.87 + 0.13)), 0.7);
      const across = side * spread * (0.67 + 0.065 * Math.sin(i * 2.41 + side));
      const forward = 0.19 + 0.34 * t + 0.038 * Math.cos(i * 1.78 + side);
      const drop = 0.08 + Math.abs(across) * (0.72 + 0.13 * Math.sin(i * 1.32));
      const distance = Math.hypot(across, forward);
      const shade = 0.92 + 0.16 * t + 0.09 * Math.sin(i * 2.16 + side);
      const base = positions.length / 3;
      vertex(0, y, z, 0.71 * shade, 1.07);
      for (const u of [0.34, 0.72]) {
        const x = across * u,
          rise = y - drop * u * u + 0.08 * spread * Math.sin(u * Math.PI),
          reach = z + forward * u;
        const width = (u < 0.5 ? 0.049 : 0.026) * (0.5 + 0.5 * spread);
        const dx = (forward * width) / distance,
          dz = (across * width) / distance;
        const fold = width * 0.43;
        vertex(x + dx, rise - fold, reach - dz, 0.78 * shade);
        vertex(x, rise, reach, 1.09 * shade, 1.09);
        vertex(x - dx, rise - fold * 0.5, reach + dz, 0.91 * shade);
      }
      vertex(across, y - drop, z + forward, 0.83 * shade, 1.04);
      indices.push(
        base,
        base + 2,
        base + 1,
        base,
        base + 3,
        base + 2,
        base + 1,
        base + 2,
        base + 4,
        base + 2,
        base + 5,
        base + 4,
        base + 2,
        base + 3,
        base + 5,
        base + 3,
        base + 6,
        base + 5,
        base + 4,
        base + 5,
        base + 7,
        base + 5,
        base + 6,
        base + 7,
      );
    }
  }

  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  // Use the shared rooted leaf sway. Its maximum displacement is z² × .009.
  const bounds = geometry.boundingBox!;
  const sway = bounds.max.z ** 2 * 0.009;
  bounds.min.y -= sway;
  bounds.max.y += sway;
  geometry.userData.finish = chemistryFoliageMaterial(leafMaterial());
  distantShapes.set(geometry, frond(8));
  return geometry;
}
