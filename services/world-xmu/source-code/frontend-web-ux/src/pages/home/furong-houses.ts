import { balustrade, casement, courses, ironGate, tablet } from "./furong-joinery";
import { ExtrudeGeometry, Shape } from "three";
import { arcadeBays, furongHouses } from "./furong-plan";
import { endGable, furongRoof, stoneCrest } from "./furong-roofs";
import type { WallPen } from "./wall-geometry";

const stone = "#c8bda5",
  red = "#a6533b",
  sand = "#d9c7a6",
  ink = "#385769";
function voussoir(r: number) {
  const s = new Shape();
  s.moveTo(-1, 0);
  s.lineTo(-1, 1.12);
  s.lineTo(1, 1.12);
  s.lineTo(1, 0);
  s.lineTo(r, 0);
  s.absarc(0, 0, r, 0, Math.PI, false);
  s.closePath();
  return new ExtrudeGeometry(s, { depth: 1, curveSegments: 10, bevelEnabled: false });
}
const arch = voussoir(0.89);
// The portal has a separate outer curve. Extending the spandrel to
// the next floor would leave the north return with a rectangular patch.
const frame = new Shape();
frame.moveTo(0.89, 0);
frame.absarc(0, 0, 1.084, 0, Math.PI, false);
frame.lineTo(-0.89, 0);
frame.absarc(0, 0, 0.89, Math.PI, 0, true);
frame.closePath();
const molding = new ExtrudeGeometry(frame, { depth: 1, curveSegments: 14, bevelEnabled: false });
const grille = new Shape();
grille.moveTo(-0.93, -2.46 / 1.21);
grille.lineTo(0.93, -2.46 / 1.21);
grille.absarc(0, 0, 0.93, 0, Math.PI, false);
grille.closePath();
const back = new ExtrudeGeometry(grille, { depth: 1, curveSegments: 12, bevelEnabled: false });
const infill = new Shape();
infill.moveTo(-1, 0);
for (let n = -6; n <= 6; n++) infill.lineTo(n / 6, Math.max(0, 1 - Math.abs(n / 6)) ** 1.32);
infill.lineTo(1, 0);
infill.closePath();
const cheek = new ExtrudeGeometry(infill, { depth: 1, bevelEnabled: false });
function doorway(c: WallPen, u: number, z: number, r: number, base: number) {
  const h = 2.46;
  c.add(molding, u, h, z - 0.32, r, 1.21, 0.47, "#87412b");
  c.add(back, u, h, z - 0.24, r, 1.21, 0.098, "#43383b");
  if (r > 2) {
    c.box(0, h + 1.25, z + 0.156, 0.352, 0.274, 0.245, "#c5af91");
    for (const k of [-1, 1]) c.box(k * 2.119, h - 0.053, z - 0.054, 0.53, 0.102, 0.581, "#ab6044");
  }
  for (const side of [-1, 1])
    c.support(u + side * r * 0.984, h / 2, z - 0.085, 0.195 * r, h, 0.47, "#833e2b");
  ironGate(c, u, z - 0.084, r);
  c.box(u, base, z - 0.05, r * 2.1, 0.16, 0.56, stone);
}
// The four arcades follow the same clear floor line. Massing and trim
// share this local frame in Blender, in both sandboxes and on foot.
export function furongHouse(c: WallPen, number: number) {
  const [east, south, yaw, width, depth] = furongHouses[number - 1]!;
  const { lot, rooftop } = c;
  c.place(east, south, yaw);
  c.lot = "";
  c.rooftop = false;
  const f = depth / 2,
    half = width / 2;
  const fourth = number === 4,
    tall = number === 2 || number === 3;
  const facade = fourth ? sand : red;
  const { bay, count } = arcadeBays(width);
  const stretch = (width - 33) / 2;
  // Each wing stops at the tower. The covered floor remains 2.52 m deep.
  for (const side of [-1, 1]) {
    const m = side * (5.5 + stretch / 2);
    c.support(m, 5.951, -1.23, stretch, 11.94, depth - 2.46, fourth ? "#a4947c" : "#843f30");
    for (let i = 0; i < count; i++) {
      const x = side * (5.5 + (i + 0.5) * bay);

      c.support(x + (side * bay) / 2, 5.97, f - 0.26, 0.555, 11.99, 0.59, facade);
      c.add(arch, x, 10.36, f - 0.56, bay / 2, 1.41, 0.62, facade);
      // Alternate radial dressings above the recessed third-floor gallery.
      for (let k = 1; k < 16; k += 2) {
        const a = (Math.PI * k) / 16;
        c.box(
          x + Math.cos(a) * bay * 0.479,
          10.36 + Math.sin(a) * 1.36,
          f + 0.079,
          0.265,
          0.253,
          0.083,
          fourth ? "#91452f" : "#d9c9af",
          0,
          Math.atan2(1.36 * Math.cos(a), -bay * 0.479 * Math.sin(a)),
        );
      }
      for (const j of [0, 1, 2]) {
        const h = 0.41 + j * 3.89;
        if (fourth) {
          const u = x + (side * bay) / 2;
          for (let n = 0; n < (j === 2 ? 3 : 5); n++) {
            const z = f + 0.069;
            c.box(u, h + 0.655 + 0.61 * n, z, 0.571, 0.102, 0.073, "#a46a51");
          }
          c.box(u, h + 0.249, f - 0.242, 0.679, 0.28, 0.704, "#a1614b");
          c.box(u, h + (j === 2 ? 1.985 : 3.609), f - 0.243, 0.693, 0.185, 0.738, "#93503c");
          if (j) casement(c, x, h + 1.68, f - 2.339, true, 0.989, false);
          else {
            c.box(x, h + 2.922, f - 2.302, 1.24, 0.348, 0.08, ink);
            c.box(x, h + 3.134, f - 2.24, 1.56, 0.121, 0.154, red);
            c.box(x, h + 1.68, f - 2.259, 0.055, 2.72, 0.103, red);
          }
        }
        if (j) balustrade(c, x, h + 0.106, f - 0.22, bay, fourth);
        c.box(x, h + 1.68, f - 2.455, j ? 1.6 : 1.4, j ? 2.15 : 2.96, 0.146, j ? ink : "#573b31");
        c.box(x, h, f - 1.39, bay, 0.21, 3.03, stone);
        c.box(x, 2.36 + j * 3.85, -f, 1.46, 2.12, 0.174, ink);
      }
    }
    const segments = fourth ? 1 : number === 3 ? 2 : 3;
    for (let k = 0; k < segments; k++) {
      const w = stretch / segments;
      const x = side * (5.5 + (k + 0.5) * w);
      furongRoof(
        c,
        x,
        12.09 - k * 0.125,
        -0.12,
        w + 0.22,
        depth + 1.56,
        2.16,
        false,
        fourth ? "#ba6845" : k % 2 ? "#9a9279" : "#a39779",
        !fourth,
      );
    }
  }
  for (const side of [-1, 0, 1]) {
    const central = side === 0,
      x = side * (half - 5.5);
    const levels = tall && !central ? 4 : 3;
    const height = levels * 3.89 + 0.52;
    const v = f + (central ? 0.62 : 0.24);
    // Recessed entrance grille between the two open galleries.
    c.support(x, height / 2 - 0.052, (v - f) / 2, 11, height + 0.104, f + v, facade);
    courses(c, x, v, 11, levels, fourth);
    for (let j = 0; j < levels; j++) {
      const y = 2.35 + 3.89 * j;
      for (const u of [-3.35, 0, 3.35]) c.box(x + u, y, -f - 0.052, 1.34, 2.1, 0.141, ink);
      const five = number === 2 && central;
      for (const u of five ? [-4.02, -2.01, 0, 2.01, 4.02] : [-3.35, 0, 3.35]) {
        if (!j && central && Math.abs(u) < 2.2) continue;
        casement(
          c,
          x + u,
          y,
          v,
          fourth,
          five ? 0.76 : 1,
          !j,
          tall && side && j > 1 ? (j === 2 ? 0.817 : 0.68) : 1,
        );
      }
    }
    if (central) {
      doorway(c, x, v + 0.346, 2.18, 0.24);
      if (fourth || number === 1)
        tablet(c, fourth ? height + 1.058 : height - 0.41, v + (fourth ? 0.239 : 0.171), fourth);
    }
    if (side) {
      const end = side * half;
      c.support(
        end,
        height / 2 - 0.035,
        0,
        0.18,
        height + 0.07,
        depth + 0.41,
        number === 1 ? red : fourth ? sand : stone,
      );
      const pt = c.project(end, 0);
      c.place(pt.x, pt.z, yaw + (side * Math.PI) / 2);
      courses(c, 0, 0.09, depth + 0.41, levels, number !== 1, true);
      for (let j = 0; j < levels; j++) {
        if (!j && number === 2 && side < 0) continue;
        if (j === levels - 1 && tall) continue;
        casement(c, 0, 2.35 + j * 3.89, 0.09, number !== 1, 1, !j, tall && j > 1 ? 0.68 : 1);
      }
      // The archive photograph of No. 2 (2004) locates this door at
      // its north end. The lawn of No. 3 has no such surveyed opening.
      if (number === 2 && side < 0) doorway(c, 0, 0.42, 1.16, 0.375);
      c.place(east, south, yaw);
    }
    if (fourth) {
      // Close the triangular side below the pitched roof at each pavilion.
      for (const end of [-1, 1])
        c.add(
          cheek,
          x + end * 5.49,
          height - 0.17,
          0,
          depth / 2,
          1.62,
          0.18,
          sand,
          (-end * Math.PI) / 2,
        );
      stoneCrest(c, x, height, v + 0.11, facade);
      furongRoof(c, x, height - 0.08, 0, 11.18, depth + 0.36, 1.73, false, "#b35c3e");
    } else {
      if (tall && central) {
        for (const u of [-5.17, -2.57, 0, 2.57, 5.17])
          c.box(u, height + 1.61, v - 0.9, 0.43, 3.54, 0.52, red);
        for (const u of [-3.87, -1.29, 1.29, 3.87])
          balustrade(c, u, height + 0.073, v - 0.816, 2.58, true);
        c.box(0, height + 0.017, v - 0.951, 11, 0.204, 2.07, stone);
        c.box(0, height + 1.57, -1.26, 10.41, 3.16, depth - 3.73, red);
        for (const a of [-3.89, -1.29, 1.29, 3.89])
          casement(c, a, height + 1.61, depth / 2 - 3.125, false, 0.89, false, 0.91);
      }
      const floor = height + (central && tall ? 3.31 : 0);
      // Sunlit ochre gable over the grey-green front pitch on the
      // corner towers. The secondary ridge is normal to the gallery.
      if (!central) endGable(c, x, floor + 0.16, depth + 2.49);
      furongRoof(
        c,
        x,
        floor + 0.16,
        0.12,
        13.63,
        depth + 2.49,
        2.93,
        true,
        central ? "#8a8369" : "#53805f",
      );
    }
  }
  c.rooftop = rooftop;
  c.lot = lot;
}
