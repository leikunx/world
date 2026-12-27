import { CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, Shape, Vector2 } from "three";
import type { WallPen } from "./wall-geometry";

// The two pagoda ways from the local OSM survey, in SIM-1 metres.
// Keep the plan small so the color sandbox needs no walking map.
export const templePagodaOutlines = [
  {
    id: 1520559235,
    outline: [
      [-824.8, -654.5],
      [-832.5, -639.6],
      [-818.4, -632.5],
      [-810.7, -647.4],
    ],
  },
  {
    id: 1520559236,
    outline: [
      [-895, -693.2],
      [-902.7, -678.3],
      [-888.6, -671.1],
      [-880.9, -686],
    ],
  },
] as const;

const towers = templePagodaOutlines.map(({ outline }) => {
  const x = outline.reduce((sum, [u]) => sum + u, 0) / outline.length;
  const z = outline.reduce((sum, [, v]) => sum + v, 0) / outline.length;
  const shape = new Shape(outline.map(([u, v]) => new Vector2(u - x, z - v)));
  const plinth = new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).rotateX(
    -Math.PI / 2,
  );
  return { x, z, outline, plinth };
});
const post = new CylinderGeometry(0.85, 1, 1, 8);
const eaves = new CylinderGeometry(0.48, 1, 1, 8);
const ring = new IcosahedronGeometry(1);
const stone = "#dfd4bb";

// Reuse the panorama's tiered profile for both mapped towers. Photo 172
// supports the stone, close eaves and ringed finial. Dimensions are estimates.
export function drawTemplePagodas(
  c: Pick<WallPen, "place" | "ox" | "oz" | "axis" | "base" | "add" | "box" | "lot" | "rooftop">,
  heightAt: (x: number, z: number) => number,
) {
  const { ox, oz, axis, base, lot, rooftop } = c;
  c.lot = "";
  c.rooftop = false;
  for (const { x, z, outline, plinth } of towers) {
    const grades = outline.map(([u, v]) => heightAt(u, v));
    grades.push(heightAt(x, z));
    c.place(x, z);
    c.base = Math.max(...grades);
    const bottom = Math.min(...grades) - c.base - 0.15;
    // Cover the same polygon used for walking collision as the ground slopes.
    c.add(plinth, 0, bottom, 0, 1, 0.48 - bottom, 1, "#b0a693");
    c.place(x, z, -0.37);
    for (let i = 1; i < 3; i++) c.box(0, 0.24 + i * 0.48, 0, 7 - i, 0.48, 7 - i, "#b0a693");
    for (let i = 0; i < 9; i++) {
      const y = 1.4 + 2.21 * i;
      const r = 3.43 - 0.194 * i;
      c.add(post, 0, y + 1, 0, r * 0.55, 2.4, r * 0.55, "#cec1a5");
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4;
        c.box(
          Math.sin(a) * r * 0.5,
          y + 0.85,
          Math.cos(a) * r * 0.5,
          0.49,
          0.77,
          0.16,
          "#544738",
          a,
        );
      }
      c.rooftop = true;
      c.add(eaves, 0, y + 1.93, 0, r, 1, r, stone);
      c.rooftop = false;
      c.add(post, 0, y + 1.48, 0, r * 0.91, 0.14, r * 0.91, "#b99c6f");
    }
    c.add(post, 0, 23, 0, 0.12, 5, 0.12, "#937443");
    for (let i = 0; i < 7; i++)
      c.add(ring, 0, 21.8 + i * 0.48, 0, 0.78 - 0.105 * i, 0.2, 0.78 - 0.105 * i, "#b4a579");
  }
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.rooftop = rooftop;
}
