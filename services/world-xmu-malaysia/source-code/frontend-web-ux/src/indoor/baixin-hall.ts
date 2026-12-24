// The open bays in VT206 have a pair of folded grilles at their jambs.
// Keep walkable space in the centre, with one closed partition to either side.
import { type Layout, range, quarterTurn as Q } from "./layout";
import { chamber, stoneShader } from "./exchange";
import { edge, windowWall } from "./room";
import { leafDoor } from "./elements";

function grille(r: Layout, x: number, z: number, w: number, n: number, folded = false) {
  r.at(x, z, 0, () => {
    r.barrier(0, 0, w, folded ? 0.323 : 0.091, 0, false, 3.112);
    range(n, w / n, (v, i) => {
      const a = ((i % 2) - 0.5) * (folded ? 0.232 : 0.031);
      r.box("silver", v, 1.555, a, 0.029, 3.105, 0.031);
      range(9, 0.304, (y) =>
        r.box(
          "silver",
          v + w / (2 * n),
          1.573 + y,
          0,
          Math.hypot(w / n, 2 * a) + 0.012,
          0.019,
          0.023,
          Math.atan2(2 * a, w / n),
        ),
      );
    });
    r.box("iron", 0, 3.121, 0, w, 0.082, 0.096);
  });
}
function pier(r: Layout, x: number, z: number) {
  r.solid("ivory", x, 1.729, z, 1.334, 3.458, 1.177);
  r.box("charcoal", x, 0.066, z, 1.377, 0.132, 1.223);
}
function stripRoof(r: Layout) {
  // The cross strips on the far side run parallel to the sliding gates.
  for (const end of [-1, 1]) {
    r.at(0, end * 11.983, 0, () => {
      r.box("putty", 0, 3.524, 0, 23.993, 0.17, 11.914);
      range(83, 0.144, (z) => r.box("ivory", 0, 3.393, z, 23.935, 0.177, 0.072));
      range(6, 1.931, (z) => r.box("lamp", 0, 3.302, z, 23.924, 0.062, 0.106));
      range(4, 5.819, (x) => r.box("ivory", x, 3.321, 0, 0.179, 0.177, 11.914));
    });
  }
  // Rounded light well in the black slatted centre bay. The trim sits
  // below the fins and a narrow warm ring outlines the milky diffuser.
  r.round("ivory", 0, 3.265, 0, 7.782, 0.135);
  r.round("warm", 0, 3.202, 0, 7.658, 0.064);
  r.round("#cae2e1", 0, 3.159, 0, 7.486, 0.032);
  range(5, 1.22, (x) => {
    const len = 2 * Math.sqrt(3.708 ** 2 - x ** 2);
    r.box("silver", x, 3.129, 0, 0.025, 0.031, len);
  });
}
export function publicHall(id: string) {
  const r = chamber(id, 24, 35.9, 3.7, "smokingMarble", ["front", "left", "right"], "linen", 1.539);
  // Fine, nearly neutral granite with a grid of movement joints. Use the
  // live floor reflection so window slits and the strip lights separate.
  r.stoneShader = () =>
    stoneShader() +
    `
    if(f==33&&n.y>.94){
      vec2 u=vP.xz;
      float fleck=grain(u*1.41)+.61*grain(u*.67);
      base=vec3(.495,.483,.441)*(.98+fleck*.69+grain(u*.036)*.155);
      base*=1.-.34*seam(u/vec2(.866,1.189),.0024);
    }
  `;
  for (const side of ["front", "left", "right"] as const)
    edge(r, side, (w) => windowWall(r, w, r.height, 0.065, true));
  stripRoof(r);
  r.box("black", 0, 3.542, 0, 24, 0.146, 12.05);
  range(96, 0.125, (z) => r.box("iron", 0, 3.388, z, 24, 0.203, 0.059));
  range(5, 2.197, (z) => r.box("lamp", 0, 3.282, z, 23.898, 0.061, 0.112));
  for (const z of [-6.037, 6.037]) {
    r.box("chalk", 0, 3.261, z, 24, 0.478, 0.614);
    r.box("iron", 0, 3.042, z, 23.978, 0.103, 0.091);
    for (const s of [-1, 1]) {
      pier(r, s * 4.723, z);
      grille(r, s * 3.418, z, 1.252, 22, true);
      grille(r, s * 8.708, z, 6.541, 37);
    }
  }
  for (const s of [-1, 1]) {
    for (const z of [-13.773, 13.773]) {
      for (const x of [3.686, 9.683]) {
        r.pillar("chalk", s * x, z, 1.114);
        r.round("black", s * x, 0.094, z, 1.173, 0.188);
      }
    }
    for (const z of [-2.174, 2.174]) {
      r.solid("ivory", s * 10.776, 1.711, z, 2.427, 3.422, 1.867);
      r.box("charcoal", s * 10.776, 0.071, z, 2.453, 0.142, 1.923);
    }
    leafDoor(r, s * 11.878, 0, -s * Q, "slat", 1.386);
  }
  r.station("VT206", 0.156, -1.112);
  return r;
}
