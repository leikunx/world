import * as T from "three";
import { Campus, post } from "./campus";
import { terrainHeight } from "./relief";

export const graphite = "#313d43";
// The speed signs share the bicycle rim batch in the full district.
export const rim = new T.TorusGeometry(1, 0.065, 6, 28);

export function gateDetails(c: Campus) {
  c.place(-745.8, -510, -1.972);
  c.base = terrainHeight(-745.8, -510);
  for (const s of [-1, 1]) {
    // The paired red/white booms reach across the outside lanes. The
    // centre lane and the two pedestrian arches stay clear.
    const hinge = s * 4.63;
    c.box(hinge, 0.62, 3.06, 0.48, 1.24, 0.56, "#354654");
    c.box(hinge, 1.26, 3.06, 0.52, 0.09, 0.61, "#d2c9b8");
    c.box(hinge, 0.71, 3.35, 0.26, 0.29, 0.03, "#efcc41");
    c.solid(hinge, 3.06, 0.48, 0.56, 1.3, true);
    // At spawn the inbound lane is open. The parked car is 1.18 m
    // off the arch axis. Use the arm's horizontal projection for the
    // contact strip, keeping the outbound boom down at its full length.
    const lift = s > 0 ? Math.PI * 0.3 : 0;
    const stripe = 0.32,
      bands = 9,
      span = stripe * Math.cos(lift);
    for (let j = 0; j < bands; j++)
      c.box(
        hinge - s * (j + 0.5) * span,
        1.04 + (j + 0.5) * stripe * Math.sin(lift),
        3.18,
        stripe,
        0.125,
        0.12,
        j % 2 ? "#b5362a" : "#f2eddf",
        0,
        -s * lift,
      );
    const width = bands * span;
    c.solid(
      hinge - (s * width) / 2,
      3.18,
      width,
      0.12,
      1.12 + bands * stripe * Math.sin(lift),
      true,
    );
    // Slim horizontal luminaires over the gate lane (SG04/000).
    const u = s * 4.86;
    c.add(post, u, 2.78, -6.95, 0.074, 5.56, 0.074, "#636b6a");
    c.solid(u, -6.95, 0.16, 0.16, 5.6, true);
    c.box(s * 3.57, 5.51, -6.95, 2.71, 0.083, 0.095, "#536064");
    c.add(post, s * 2.67, 5.28, -6.95, 0.034, 0.46, 0.034, "#3d4b4d");
    c.box(s * 2.67, 5.04, -6.95, 0.78, 0.112, 0.24, "#475659");
    c.box(s * 2.67, 4.968, -6.95, 0.73, 0.052, 0.21, "#f9e7bd");
    // Stone quoins and the dark recessed moulding around the main arch.
    c.box(0, 8.532, s * 0.976, 0.468, 0.45, 0.282, "#485655");
    c.box(0, 8.771, s * 0.991, 0.615, 0.092, 0.37, "#384845");
    for (let j = 0; j < 46; j++) {
      const a = ((j + 0.5) * Math.PI) / 46;
      c.box(
        4.157 * Math.cos(a),
        4.45 + 4.157 * Math.sin(a),
        s * 0.948,
        0.054,
        0.288,
        0.056,
        "#656362",
        0,
        a,
      );
    }
    for (const x of [4.38, 5.58, -4.38, -5.58])
      for (let j = 0; j < 8; j++)
        c.add(post, x, 1.5 + j * 0.923, s * 0.98, 0.489, 0.022, 0.489, "#b5a99d");
    // Separate five-kilometre speed signs face approaching traffic.
    const x = s * 5.93,
      z = s * 2.53;
    c.add(post, x, 1.85, z, 0.045, 3.7, 0.045, "#6e716d");
    c.box(x, 3.53, z, 1.08, 1.45, 0.069, "#ecede8");
    const angle = s > 0 ? 0 : Math.PI;
    c.add(rim, x, 3.747, z + s * 0.046, 0.362, 0.362, 0.3, "#bc4933");
    c.sign("5", x, 3.747, z + s * 0.068, 0.52, 0.616, "transparent", graphite, angle);
    c.sign("保持车距", x, 3.139, z + s * 0.066, 0.89, 0.245, "transparent", "#295756", angle);
  }
  c.place();
  c.base = undefined;
}
