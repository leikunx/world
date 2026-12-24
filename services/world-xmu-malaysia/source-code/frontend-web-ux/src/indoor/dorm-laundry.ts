// Four front-loading pairs and the wall notice are visible in the D block
// photograph. The window and aisle extent are local estimates.
import { range, quarterTurn as Q } from "./layout";
import { edge, windowWall } from "./room";
import { chamber } from "./exchange";
import { washer } from "./washers";
import { leafDoor } from "./elements";

export function laundryRoom(id: string) {
  const r = chamber(id, 6.324, 3.13, 2.875, "porcelainWhite", ["right"], "marble", 1.383);
  edge(r, "right", (w) => windowWall(r, w, r.height, 0.812, false));
  r.solid("marble", -2.141, 1.438, -1.002, 0.868, 2.876, 1.126);
  for (const [x, z, angle] of [
    [-2.143, -0.422, 0],
    [-2.592, -0.997, -Q],
  ] as const) {
    r.at(x, z, angle, () => {
      r.box("#e59eb7", 0, 1.417, 0, 0.658, 0.873, 0.028);
      r.box("ivory", 0, 1.419, 0.016, 0.606, 0.814, 0.017);
      r.sign("SELF SERVICE\nLAUNDRY", 0, 1.641, 0.028, 0.557, 0.186, 0, "#d87496");
      range(6, 0.049, (v, j) =>
        r.box("#b93556", 0, 1.376 + v, 0.027, j % 3 ? 0.435 : 0.348, 0.017, 0.006),
      );
      r.sign("D", 0, 1.147, 0.031, 0.485, 0.141, 0, "chalk");
    });
  }
  for (let j = 0; j < 4; j++) {
    const x = -1.274 + 0.802 * j;
    washer(r, x, -1.096, 0);
    for (const level of [0, 1]) {
      // Information decal on the outside of the porthole.
      r.box(level ? "#d76587" : "azure", x, 0.549 + level * 0.996, -0.488, 0.421, 0.064, 0.008);
      r.box("ivory", x, 0.549 + level * 0.996, -0.48, 0.327, 0.009, 0.003);
      for (const s of [-1, 1])
        r.box("silver", x + s * 0.166, 0.462 + level * 0.996, -0.491, 0.048, 0.052, 0.004);
      const y = 0.518 + level * 0.996;
      r.sign(String(1 + j + 4 * level), x - 0.258, y + 0.231, -0.544, 0.104, 0.104, 0, "iron");
      r.sign(
        level ? "Dryer" : "Washer",
        x + 0.212,
        y + 0.378,
        -0.549,
        0.262,
        0.087,
        0,
        level ? "#de7193" : "azure",
      );
      for (const s of [-1, 1]) {
        r.box("silver", x + 0.293 * s, y - 0.133, -0.524, 0.044, 0.117, 0.037);
      }
      r.box("iron", x - 0.287, y - 0.347, -0.521, 0.126, 0.116, 0.027);
      r.box("silver", x - 0.287, y - 0.339, -0.502, 0.068, 0.016, 0.022);
      r.round("scarlet", x - 0.287, y - 0.378, -0.5, 0.017, 0.017, Q);
    }
  }
  r.solid("ivory", 2.562, 0.371, -0.934, 0.923, 0.742, 0.912);
  r.round("#ca4a45", 2.474, 0.163, -0.162, 0.431, 0.326);
  r.barrier(2.474, -0.162, 0.431, 0.431, 0, true, 0.326);
  r.round("wineEnamel", 2.474, 0.328, -0.162, 0.393, 0.012);
  leafDoor(r, -3.083, 0.642, Q, "putty", 1.175);
  r.box("ivory", 0, 2.839, 0, 6.298, 0.061, 3.103);
  range(3, 1.972, (x) => r.box("lamp", x, 2.784, 0, 1.636, 0.049, 0.161));

  r.entry(-2.232, 0.918, -0.821, -0.061);
  return r;
}
