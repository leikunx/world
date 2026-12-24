// VT191–192 and VT195. The twin room reverses the wet core and window.
// The glass return, low desk and door recess use independent collision shapes.
import { range, quarterTurn as Q, rad } from "./layout";
import { chamber, cove, downlights, gather, armchair, cafeChair } from "./exchange";
import { leafDoor } from "./elements";
import { bed, bedside, tv, showerGlass, vanity, wc } from "./guest-fixtures";

export function guestRoom(id: string) {
  const twin = id === "180";
  const s = twin ? -1 : 1,
    x = s * 0.86;
  const r = chamber(id, 8.4, 4.5, 2.88, "blueWeave", [], "eggshell", 1.426);
  cove(r, 1.565 * s, 0, 5.25, 4.5);
  downlights(r, x, 0.121, 2, 2, 2.711, 2.68);
  // Carpet stops at the stone entrance and in the bathroom.
  r.box("smokingMarble", -2.528 * s, 0.004, 0, 3.34, 0.008, 4.5);
  r.solid("glass", -0.877 * s, 1.316, -0.873, 0.023, 2.628, 2.736);
  r.solid("glass", -1.418 * s, 1.314, 0.495, 1.076, 2.628, 0.025);
  r.solid("travertine", -3.684 * s, 1.437, 0.501, 1.027, 2.874, 0.143);
  r.box("bronzeOak", -2.52 * s, 2.669, 0.494, 3.351, 0.415, 0.145);
  r.box("honeyOak", -0.875 * s, 2.668, -0.865, 0.178, 0.416, 2.765);
  for (const y of [0.087, 2.421]) {
    r.box("bronzeOak", -0.872 * s, y, -0.861, 0.072, 0.105, 2.717);
    r.box("bronzeOak", -1.401 * s, y, 0.492, 1.067, 0.105, 0.069);
  }
  for (const [u, z] of [
    [0.874, -2.054],
    [0.876, 0.415],
    [1.924, 0.5],
    [3.137, 0.501],
  ] as const)
    r.solid("honeyOak", -u * s, 1.321, z, 0.12, 2.642, 0.15);
  leafDoor(r, -4.135 * s, 1.267, s * Q, "honeyOak", 1.06);
  r.solid("oak", -2.681 * s, 1.387, 1.954, 2.789, 2.774, 0.574);
  r.solid("slat", -2.31 * s, 1.443, 1.65, 1.327, 1.392, 0.024);
  r.box("naturalStone", -2.311 * s, 0.763, 1.612, 1.347, 0.053, 0.24);
  r.box("warm", -2.311 * s, 2.125, 1.618, 1.306, 0.025, 0.084);
  r.round("iron", -2.473 * s, 0.932, 1.604, 0.146, 0.283);
  range(2, 0.163, (u) => r.round("chalk", -2.161 * s + u, 0.854, 1.584, 0.098, 0.128));
  r.solid("travertine", -2.504 * s, 1.392, -2.205, 3.371, 2.785, 0.083);
  showerGlass(r, -3.597 * s, -2.144, 1.124, 1.631, s);
  wc(r, -2.708 * s, -2.144);
  vanity(r, -1.697 * s, -2.137, 1.417);
  r.round("steel", -2.431 * s, 0.147, -1.316, 0.207, 0.294);
  r.round("iron", -2.431 * s, 0.297, -1.316, 0.171, 0.012);
  range(3, 0.093, (u) => r.box("linen", -2.721 * s, 1.682 + u, -2.028, 0.463, 0.084, 0.246));
  downlights(r, -2.588 * s, -0.773, 2, 1, 1.433, 1);
  // Fluted head panel on the double, smooth upholstered panels on the twin.
  r.solid("honeyOak", x, 1.379, -2.162, 3.231, 2.758, 0.173);
  range(6, 0.517, (u) => r.box("eggshell", x + u, 1.339, -2.064, 0.509, 2.673, 0.041));
  r.box("warm", x, 2.689, -2.015, 3.133, 0.047, 0.044);
  if (twin) {
    for (const sign of [-1, 1]) bed(r, x + sign * 0.741, -1.978, 1.182, true);
    bedside(r, x, -1.681);
    bedside(r, x - 1.593, -1.684, true);
  } else {
    range(16, 0.095, (u) => r.box("bronzeOak", x + u, 1.894, -2.021, 0.035, 1.441, 0.046));
    bed(r, x, -1.971, 1.921);
    for (const sign of [-1, 1]) bedside(r, x + sign * 1.247, -1.677, sign === -1);
  }
  gather(r, 4.072 * s, 0, 4.44, -s * Q, twin ? "curtain" : "tanCurtain");
  tv(r, x, 2.222, 3.301, false);
  if (twin) {
    armchair(r, -3.566, 0.453, Q - 0.39, "eggshell", 0.674);
    cafeChair(r, -3.49, 1.735, Q + 0.622);
  } else {
    armchair(r, 3.031, -1.485, -0.279, "eggshell", 0.826);
    r.solid("bronzeOak", 2.789, 0.31, -0.793, 0.441, 0.621, 0.401);
    r.box("jadeResin", 2.76, 0.69, -0.782, 0.206, 0.147, 0.114);
    cafeChair(r, 2.986, 1.66, Q + 0.42);
  }
  r.barrier(3.495 * s, 1.094, 0.791, 0.791, 0, true, 0.787);
  r.round("carrara", 3.495 * s, 0.763, 1.094, 0.791, 0.041);
  r.round("bronzeOak", 3.495 * s, 0.398, 1.094, 0.211, 0.756);
  r.round("iron", 3.495 * s, 0.042, 1.094, 0.452, 0.073);
  r.station(twin ? "VT195" : "VT191", x, 0.968);
  if (!twin) r.station("VT192", -2.775, -0.312, rad(-17));
  return r;
}
