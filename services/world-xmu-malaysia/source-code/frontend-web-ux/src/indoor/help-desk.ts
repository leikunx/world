// B1-107, two views published by Student Affairs. The left entrance is
// modelled with its leaves open. This is a local visit, not a surveyed tie
// to B1 or evidence of the current reception schedule.
import { type Layout, range, quarterTurn as Q, halfTurn as H } from "./layout";
import { chamber, downlights, cove } from "./exchange";
import { glass, pull } from "./room";
import { pleats } from "./teaching";
import { monitor, shelf, chair } from "./furniture";
import { leafDoor } from "./elements";
import { waiting } from "./waiting";

function belt(r: Layout, x: number) {
  // A belt is solid at waist height, the base is wider than the upright.
  for (const z of [-1.238, 0.253]) {
    r.round("steel", x, 0.023, z, 0.321, 0.046);
    r.round("silver", x, 0.054, z, 0.241, 0.018);
    r.round("chrome", x, 0.494, z, 0.048, 0.891);
    r.round("iron", x, 0.943, z, 0.075, 0.116);
    r.barrier(x, z, 0.321, 0.321, 0, true, 0.062);
    r.barrier(x, z, 0.075, 0.075, 0, true, 1.001);
  }
  r.solid("redCloth", x, 0.936, -0.4925, 0.018, 0.061, 1.479);
}
function windowDesk(r: Layout, x: number, office: string) {
  r.at(x, -2.418, 0, () => {
    r.solid("cream", 0, 0.481, 0, 1.728, 0.962, 0.795);
    range(3, 0.576, (u) => r.box("ivory", u, 0.464, 0.398, 0.573, 0.899, 0.035));
    r.box("maple", 0, 0.953, 0.011, 1.73, 0.076, 0.87);
    r.box("ivory", 0, 0.996, 0.011, 1.73, 0.016, 0.883);
    r.sign(office, 0, 0.739, 0.419, 0.665, 0.212, 0, "chalk");
    r.box("glass", 0, 1.438, 0.08, 1.384, 0.846, 0.019);
    for (const u of [-0.685, 0.685]) r.box("silver", u, 1.432, 0.08, 0.013, 0.875, 0.017);
    r.at(-0.192, -0.138, H, () => monitor(r, 0, 0), 0.24);
    chair(r, 0, -1.099, H, "graphite", "iron", true);
    for (const u of [0.244, -0.498]) {
      r.box("chrome", u, 1.019, 0.242, 0.191, 0.03, 0.12);
      r.box("linen", u, 1.166, 0.242, 0.19, 0.278, 0.004, 0, -0.105);
      range(6, 0.022, (y) =>
        r.box("steel", u, 1.159 + y, 0.247 - y * 0.113, 0.154, 0.008, 0.003, 0, -0.105),
      );
      r.box("azure", u, 1.27, 0.239, 0.18, 0.034, 0.01);
    }
  });
}
export function helpDesk(id: string) {
  const r = chamber(id, 11.814, 14.47, 3.57, "porcelainWhite", [], "linen", 1.44);
  const z = 4.036;
  // The two glazed panels flanking the portal stay solid. The actual
  // entrance is framed by the open pair and a fixed transom above.
  glass(r, -5.086, z, 1.642, r.height, 0, false, "black");
  glass(r, 1.636, z, 8.542, r.height, 0, false, "black");
  r.solid("glass", -3.45, 2.937, z, 1.63, 1.266, 0.022);
  r.box("iron", -3.45, 2.303, z, 1.63, 0.053, 0.075);
  for (const s of [-1, 1]) {
    const x = -3.45 + s * 0.816;
    r.at(x, z + 0.41, s * Q, () => {
      glass(r, 0, 0, 0.816, 2.273, 0, false, "black");
      pull(r, -0.24, 0.034);
    });
  }
  for (const x of [-0.952, 2.95, 5.694]) pleats(r, x, z - 0.104, 0.872, "olive", 0, true);
  r.sign("107\nStudent Affairs\nLobby", 1.807, 1.691, z + 0.044, 0.906, 0.481, 0, "ivory");
  r.sign(
    "Accommodation Office\nCareer Services\nHelp Desk",
    -2.016,
    1.584,
    z + 0.044,
    0.962,
    0.432,
    0,
    "ivory",
  );
  for (const t of [1.141, 5.336, 6.897]) r.box("base", 0, 0.002, t, 11.791, 0.004, 0.411);
  for (const x of [-4.991, 4.262]) r.box("oak", x, 0.004, 5.59, 0.228, 0.005, 3.098);
  for (const x of [0.798, 3.681]) {
    r.at(x, 3.158, -Q, () => waiting(r, 0, 0, 4, false));
    range(3, 0.657, (u) => chair(r, u + x, 1.729, H, "#383435", "chrome"));
  }
  r.solid("ivory", -5.593, 1.162, 1.642, 0.527, 2.324, 0.74);
  range(4, 0.395, (y) => {
    r.box("iron", -5.298, 1.28 + y, 1.642, 0.068, 0.043, 0.672);
    for (const s of [-1, 1])
      r.box(
        s === 1 ? "printNight" : "printRose",
        -5.253,
        1.431 + y,
        1.642 + s * 0.154,
        0.011,
        0.303,
        0.249,
        Q,
        0,
        -0.235,
      );
  });
  r.pillar("porcelainWhite", 1.436, -4.761, 0.693);
  for (const s of [-1, 1]) {
    r.solid("cream", s * 4.729, 0.497, -3.157, 0.799, 0.994, 2.291);
    r.box("ivory", s * 4.729, 1.01, -3.157, 0.857, 0.034, 2.352);
    shelf(r, s * 5.62, -4.362, 4.732, 2.451, 5, 5, "maple", true, -s * Q, 0.479);
    shelf(r, s * 3.165, -6.9, 3.992, 2.33, 5, 5, "birch", true);
  }
  leafDoor(r, -0.116, -7.141, 0, "putty", 1.074);
  r.box("chalk", 0, 2.72, -7.151, 0.756, 0.381, 0.079);
  range(5, 1.73, (x, j) => windowDesk(r, x, j < 2 ? "Help Desk" : "Accommodation"));
  for (const x of [-2.242, -0.314, 1.614]) belt(r, x);
  r.round("chrome", -0.314, 1.102, 0.253, 0.032, 0.317);
  r.box("iron", -0.314, 1.198, 0.253, 0.571, 0.294, 0.031);
  r.sign("← Help Desk\nAccommodation →", -0.314, 1.198, 0.271, 0.544, 0.262, 0, "ivory");
  cove(r, 0, 1.015, 11.696, 5.836, true, 0.197);
  downlights(r, 0, -0.01, 5, 7, 2.193, 2.101, 0.248);
  for (const x of [-4.363, 3.819]) r.box("vent", x, 3.525, -3.931, 0.971, 0.092, 0.98);
  r.entry(-1.897, 6.794, 0.078, -0.031);
  return r;
}
