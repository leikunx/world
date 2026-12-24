// VT221. A separate washroom study. No invented access to a residence.
import { type Layout, range, quarterTurn as Q, halfTurn as H } from "./layout";
import { chamber, downlights } from "./exchange";
import { wc } from "./guest-fixtures";
import { leafDoor } from "./elements";
function hose(r: Layout, x: number, z: number, width: number, start: number, height: number) {
  const y = (t: number) => start - 4 * height * t * (1 - t);
  for (let j = 0; j < 24; j++) {
    const y0 = y(j / 24),
      y1 = y((j + 1) / 24);
    r.box(
      "chrome",
      x + ((j + 0.5) * width) / 24,
      (y0 + y1) / 2,
      z,
      Math.hypot(width / 24, y1 - y0) + 0.002,
      0.014,
      0.014,
      0,
      0,
      Math.atan2(y1 - y0, width / 24),
    );
  }
}
export function bathroom(id: string) {
  const r = chamber(id, 2.836, 2.497, 2.577, "tile", [], "tile", 1.246);
  r.stoneShader = () => `
   if(f==2){
     vec2 pt=abs(n.y)>.7 ? vP.xz : abs(n.z)>.7 ? vP.xy : vP.zy;
     vec2 tile=pt/vec2(.606,.319);
     base*=1.74+grain(pt*.287)*.11+grain(floor(tile)*.162)*.14;
     if(abs(n.z)>.6 && vP.z<-.9 && abs(vP.x-.096)<.329) base*=.488;
     base=mix(base,vec3(.85,.842,.812),seam(tile,.004)*.61);
   }
 `;
  // Recessed vanity beside the entrance. The planar reflection shares the
  // physical height of the basin and is clipped to the real mirror panel.
  r.solid("black", -0.917, 0.785, -0.887, 0.966, 0.131, 0.673);
  r.box("slat", -0.931, 0.404, -1.131, 0.912, 0.747, 0.158);
  r.oval("porcelainWhite", -0.902, 0.866, -0.836, 0.542, 0.071, 0.389);
  r.oval("base", -0.902, 0.892, -0.836, 0.401, 0.029, 0.303);
  r.round("silver", -0.913, 0.949, -1.1, 0.039, 0.173);
  r.box("chrome", -0.913, 1.023, -1.028, 0.031, 0.025, 0.151);
  r.box("iron", -0.899, 1.621, -1.194, 0.958, 1.226, 0.037);
  r.box("mirrorWall", -0.899, 1.621, -1.162, 0.916, 1.181, 0.018);
  r.solid("tile", 0.487, 1.289, -0.655, 0.122, 2.578, 1.188);
  r.box("linen", -0.266, 1.827, -1.154, 0.239, 0.423, 0.133);
  r.round("base", -0.266, 1.742, -1.08, 0.062, 0.031, Q);
  r.round("silver", 0.217, 1.725, -1.171, 0.023, 0.719);
  r.round("silver", 0.219, 1.868, -1.094, 0.133, 0.042, Q - 0.379);
  hose(r, -0.238, -1.079, 0.459, 1.644, 0.671);
  for (const z of [-0.93, -0.407]) r.box("steel", 0.371, 1.017, z, 0.119, 0.024, 0.017);
  range(14, 0.039, (z) => r.box("iron", 0.373, 1.014, z - 0.672, 0.141, 0.013, 0.011));
  r.box("iron", 0.306, 1.081, -0.684, 0.023, 0.028, 0.571);
  r.box("graphite", 0.156, 0.005, -1.083, 0.129, 0.01, 0.128);
  range(6, 0.018, (y) => r.box("silver", 0.156, 0.011, -1.083 + y, 0.118, 0.001, 0.005));
  r.box("silver", 1.384, 0.815, -0.319, 0.032, 0.073, 0.183);
  r.round("linen", 1.311, 0.778, -0.319, 0.121, 0.124, Q);
  range(16, 0.035, (z) => r.box("iron", 0.31, 1.047, z - 0.684, 0.009, 0.063, 0.008));
  for (const x of [-1.196, -0.211]) r.box("black", x, 1.127, 1.12, 0.057, 2.254, 0.074);
  r.box("black", -0.703, 2.227, 1.12, 1.047, 0.063, 0.074);
  wc(r, 0.984, -1.139);
  for (const y of [1.817, 1.919]) r.box("silver", 0.967, y, -1.064, 0.674, 0.021, 0.027);
  for (const u of [-1, 1]) r.box("steel", 0.967 + u * 0.29, 1.817, -1.152, 0.016, 0.024, 0.182);
  leafDoor(r, -0.703, 1.181, H, "putty", 0.943);
  downlights(r, 0, 0.084, 2, 1, 1.289, 1);
  r.station("VT221", -0.237, 0.307, 0.119);
  return r;
}
