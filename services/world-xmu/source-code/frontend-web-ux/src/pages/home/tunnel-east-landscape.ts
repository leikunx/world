import { type Campus, post } from "./campus";
import { canopy } from "./plants";
import { terrainHeight, tunnelYaw, tunnelZ } from "./relief";

const portal = 805.4;
const bark = "#514639";
const leaves = ["#708857", "#55734d", "#779163", "#658050", "#496749"];
const undergrowth = ["#49633b", "#536d3e", "#708148", "#60784c", "#3d5a3c"];

// Photo 01 and 02 both show a wooded ridge behind the exposed retaining
// grid. Deeper, taller crowns meet the irregular front edge of the woodland.
// Offsets are in the portal frame, with v increasing toward the apartments.
const trees = [
  [-27, -9, 1.24],
  [-21.5, -8, 1.15],
  [-16, -7, 1.56],
  [-11, -9.8, 1.08],
  [-5.7, -10.8, 1.64],
  [5.6, -8.6, 1.57],
  [10.4, -10.2, 1.12],
  [15.1, -6.2, 1.42],
  [20.6, -7.8, 1.4],
  [26.8, -9.8, 1.18],
  [-33, -18, 1.33],
  [-25.9, -17.2, 1.42],
  [-18.8, -15.6, 1.22],
  [-12.4, -18.4, 1.58],
  [-6.4, -16.7, 1.46],
  [5.4, -16.4, 1.5],
  [12.3, -19.2, 1.29],
  [18.7, -16.1, 1.56],
  [25.2, -16.4, 1.38],
  [31.1, -20.3, 1.41],
  [-31.3, -26.6, 1.35],
  [-22.7, -24.8, 1.66],
  [-14.5, -26.9, 1.35],
  [-6.9, -26.3, 1.66],
  [5.9, -24.9, 1.52],
  [14.1, -26.8, 1.7],
  [21.8, -23.4, 1.34],
  [30.7, -28.4, 1.6],
  [37.4, -25.2, 1.29],
  [-11.5, 1.8, 0.99],
  [-15.2, 7.6, 0.86],
  [10.3, 2.4, 0.93],
  [13.5, 8, 1.08],
] as const;

function crown(
  c: Campus,
  u: number,
  y: number,
  v: number,
  width: number,
  height: number,
  phase: number,
  tint: string,
) {
  // Intersecting leaf clusters with a slight lean give each clump depth
  // from the road and from inside the arch. All reuse the shared foliage map.
  for (let j = 0; j < 3; j++) {
    c.add(
      canopy,
      u,
      y + (j - 1) * height * 0.055,
      v,
      width * (j === 2 ? 0.87 : 1),
      height,
      1,
      tint,
      phase + (j * Math.PI) / 3,
      0.15 * Math.sin(phase + j),
      (j - 1) * 0.46,
    );
  }
}

function broadleaf(c: Campus, u: number, v: number, size: number, phase: number) {
  const p = c.project(u, v);
  if (c.clearPlanting?.(p.x, p.z) || c.game.solid(p.x, p.z, 0.6)) return;
  const height = 4.0 * size;
  const width = 0.23 * size;
  c.base = terrainHeight(p.x, p.z);
  c.add(post, u, height * 0.5 - 0.13, v, width, height + 0.26, width, bark);
  c.solid(u, v, 2 * width, 2 * width, height, true);
  for (let i = 0; i < (c.high ? 7 : 6); i++) {
    // Inner crowns spread over the vault from trunks rooted clear of it.
    const overArch = i === 0 && Math.abs(u) < 7;
    const angle = overArch ? (-Math.sign(u) * Math.PI) / 2 : phase + i * 2.39996;
    const arm = size * (overArch ? 2.47 : i < 5 ? 1.55 + 0.38 * Math.sin(angle * 3.58) : 0.52);
    const rise = size * (overArch ? 2.0 : i < 5 ? 1.4 + 0.52 * Math.sin(angle * 6.14) : 2.66);
    const dx = Math.sin(angle) * arm;
    const dz = Math.cos(angle) * arm;
    const fork = height * 0.68;
    const w = size * (3.28 + 0.47 * Math.cos(angle * 2.99));
    const tint = leaves[Math.floor((phase * 1.33 + i * 1.8) % leaves.length)]!;
    c.add(
      post,
      u + dx / 2,
      fork + rise / 2,
      v + dz / 2,
      width * 0.39,
      Math.hypot(arm, rise),
      width * 0.39,
      bark,
      angle,
      0,
      Math.atan2(arm, rise),
    );
    crown(c, u + dx, fork + rise, v + dz, w, w * (i < 5 ? 0.76 : 1.06), angle, tint);
  }
}

export function buildTunnelEastLandscape(c: Campus) {
  // The tunnel master already includes the grid and stone arch. These are
  // runtime plants on its banks and hillside, so skip the Blender exporter.
  if (c.scene.userData.recordLot) return;
  const { base, ox, oz, axis, lot, rooftop } = c;
  c.place(portal, tunnelZ(portal), tunnelYaw + Math.PI / 2);
  c.lot = "";
  c.rooftop = false;
  for (const [i, [u, v, size]] of trees.entries()) broadleaf(c, u, v, size, i * 2.39996 + 0.13);

  // A low edge behind the retaining head leaves the grid readable. Stagger
  // each bank differently and open the forecourt at the end of the fence.
  c.base = undefined;
  for (let i = 0; i < 12; i++) {
    const wave = i * 2.39996;
    const u = -8.05 + i * 1.47;
    const v = -2.16 - 0.69 * Math.cos(wave);
    crown(c, u, 0.37, v, 2.12, 0.83 + 0.33 * Math.sin(wave), wave, undergrowth[i % 5]!);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const wave = i * 2.39996 + side;
      const u = side * ((side > 0 ? 8.6 : 10.1) + i * 0.46 + 0.57 * Math.sin(wave));
      const v = -1.4 + i * 1.05 + 0.49 * Math.cos(wave * 1.35);
      const h = 0.77 + 0.35 * Math.sin(wave * 2.08) + (11 - i) * 0.045;
      const p = c.project(u, v);
      if (c.clearPlanting?.(p.x, p.z) || c.game.solid(p.x, p.z, 0.3)) continue;
      crown(c, u, h * 0.43, v, 2.38 + 0.47 * Math.cos(wave), h, wave, undergrowth[i % 5]!);
      if (c.high)
        crown(
          c,
          u + side * 0.54,
          0.26,
          v + 0.84,
          1.51,
          0.72,
          wave + 1.83,
          undergrowth[(i + 2) % 5]!,
        );
    }
    for (let i = 0; i < 20; i++) {
      const wave = i * 2.39996 - side;
      const u = side * (2 + (i % 7) * 4.3 + 1.19 * Math.sin(wave));
      const v = -5.8 - Math.floor(i / 7) * 5.2 + 1.17 * Math.cos(wave);
      const h = 1.56 + 0.62 * Math.cos(wave * 1.41);
      crown(c, u, h * 0.42, v, 3.04 + 0.51 * Math.sin(wave), h, wave, undergrowth[i % 5]!);
    }
  }
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.rooftop = rooftop;
}
