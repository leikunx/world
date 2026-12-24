import { CylinderGeometry, MeshLambertMaterial } from "three";
import type { WallPen } from "./wall-geometry";

// Survey field 1485989280. The sandbox does not load the walking game or
// its field data. The equipment tests check this transform against the pitch.
export const standOrigin = { x: -974.95, z: -92.6, yaw: 1.12 };
type Landing = (u: number, v: number, w: number, d: number, h: number) => void;
const shaft = new CylinderGeometry(1, 1, 1, 16);
const face = new CylinderGeometry(1, 1, 1, 40);
face.userData.finish = new MeshLambertMaterial();
function shield(c: WallPen) {
  // The long, round-ended plaque in photo 145 differs from the circular
  // university seal. Preserve its silhouette. The rim text is unreadable.
  const navy = "#132a49",
    rim = "#8d8271",
    pale = "#d3dedf";
  function layer(z: number, r: number, h: number, color: string) {
    c.box(0, 1.34 + h / 2, z, r * 2, h, 0.044, color);
    c.add(face, 0, 1.34, z, r, 0.043, r, color, 0, 0, Math.PI / 2);
  }
  layer(49.226, 0.78, 1.27, navy);
  layer(49.191, 0.627, 1.13, rim);
  layer(49.154, 0.547, 1.06, navy);
  for (const s of [-1, 1]) {
    c.box(s * 0.149, 1.464, 49.119, 0.152, 0.23, 0.03, pale);
    c.box(s * 0.2, 1.68, 49.12, 0.122, 0.13, 0.03, pale);
  }
  c.box(0, 1.583, 49.116, 0.46, 0.11, 0.036, pale);
  for (let j = -2; j <= 2; j++) c.box(j * 0.1, 1.687, 49.117, 0.059, 0.093, 0.032, pale);
  c.add(face, 0, 1.413, 49.09, 0.073, 0.03, 0.073, navy, 0, 0, Math.PI / 2);
}

// The east side of Yanwu. Reference 145 shows a shallow curved tiled canopy,
// with a red soffit, open upper section and stairs continuing on either end.
export function fieldStand(c: WallPen, landing?: Landing) {
  const stone = "#a7a398",
    red = "#9d332a",
    black = "#263947",
    lash = "#69747a";
  const centre = 52.45;
  c.box(0, 1.14, centre, 22, 3.14, 6.3, stone);
  c.box(0, 2.8, centre, 22.45, 0.22, 6.63, "#d4cbb7");
  c.solid(0, centre, 22.2, 6.45, 3, true);
  shield(c);
  for (const z of [49.84, 54.9]) c.box(0, 4.7, z, 22.35, 0.285, 0.27, red);
  for (const s of [-1, 1]) {
    // A narrower pair of steps between each pair of seating tiers is
    // walkable. The decks share the tread edges and prevent side entry
    // through a tall riser. The inspection pen only needs the geometry.
    function tier(x: number, z: number, w: number, d: number, h: number, tint: string) {
      c.box(x, h / 2 - 0.22, z, w, h + 0.44, d, tint);
      c.box(x, h - 0.012, z - d / 2 + 0.062, w, 0.031, 0.127, "#e3d5bd");
      landing?.(x, z, w, d, h);
    }
    for (let i = 0; i < 7; i++) {
      const h = 0.32 * (i + 1),
        z = 48.18 + 1.12 * i;
      for (const edge of [-1, 1])
        tier(s * 24.4 + edge * 7.175, z, 12.35, 1.12, h, i % 2 ? "#bcb29d" : "#b7ad9c");
      tier(s * 24.4, z - 0.28, 2, 0.56, i ? h - 0.16 : 0.116, "#cfc6b5");
      tier(s * 24.4, z + 0.28, 2, 0.56, h, "#cfc6b5");
    }
    c.box(s * 9.88, 1.02, 49.219, 1.27, 2.13, 0.13, "#2b2726");
    c.box(s * 9.88, 2.12, 49.112, 1.48, 0.14, 0.31, "#d4c5a8");
    c.box(s * 9.88, 1.05, 49.151, 0.042, 2.1, 0.05, "#706153");
    c.box(s * 9.14, 0.97, 49.14, 0.2, 2.01, 0.23, "#cdc1aa");
    for (const z of [49.84, 54.9]) {
      for (const j of [2, 5.62, 9.36]) {
        c.add(shaft, s * j, 3.69, z, 0.304, 1.68, 0.304, "#87827d");
        c.box(s * j, 4.64, z, 0.67, 0.16, 0.66, red);
        for (const dir of [-1, 1])
          c.box(s * j + 0.418 * dir, 4.31, z, 0.12, 1.074, 0.22, red, 0, -dir * 0.817);
      }
    }
  }
  for (let i = 1; i < 6; i++) c.box(0, 0.455 * i, 49.284, 18.15, 0.018, 0.044, "#827e79");
  for (let i = -11; i <= 11; i++)
    c.box(
      0.812 * i,
      0.455 * (3 + (i % 2 === 0 ? 0.5 : -0.5)),
      49.288,
      0.015,
      0.441,
      0.041,
      "#89847a",
    );
  // A series of cross sections follows the crown, with a separate red fascia.
  const panels = 34,
    size = 28 / panels;
  const crest = (x: number) => 5.12 + 1.61 * (1 - (x / 14) ** 2);
  const previous = c.rooftop;
  c.rooftop = true;
  for (let i = 0; i < panels; i++) {
    const u = -14 + i * size,
      x = u + size / 2,
      y = crest(x);
    const rz = Math.atan2(crest(u + size) - crest(u), size);
    const width = size / Math.cos(rz) + 0.012;
    for (const end of [-1, 1]) {
      c.box(x, y - 0.167, centre + end * 2.63, width, 0.197, 5.75, red, 0, rz, end * 0.298);
      c.box(x, y, centre + end * 2.63, width, 0.173, 5.75, black, 0, rz, end * 0.298);
      c.box(x, y - 0.771, centre + end * 5.362, width, 0.119, 0.182, lash, 0, rz);
      for (const dx of [-0.282, 0, 0.282])
        c.box(
          x + dx,
          y + 0.101 + dx * Math.tan(rz),
          centre + end * 2.63,
          0.061,
          0.072,
          5.755,
          "#435363",
          0,
          rz,
          end * 0.298,
        );
    }
    c.box(x, y + 0.895, centre, width, 0.211, 0.37, "#424c4e", 0, rz);
  }
  c.rooftop = previous;
}
