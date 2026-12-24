// VT188, 189 and 190 show the suite from three different rooms. The floor
// plan between those centres is an estimate, separate from campus navigation.
import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { bed, bedside, tv, showerGlass, vanity, wc } from "./guest-fixtures";
import { chamber, gather, cove, downlights, armchair } from "./exchange";
import { lounge } from "./furniture";
import { leafDoor } from "./elements";

function bath(r: Layout) {
  r.box("smokingMarble", -2.94, 0.004, -2.608, 5.796, 0.008, 3.088);
  r.solid("travertine", -2.932, 1.49, -4.084, 5.77, 2.98, 0.112);
  r.solid("travertine", -5.768, 1.49, -2.596, 0.144, 2.98, 3.008);
  wc(r, -5.208, -3.97);
  showerGlass(r, -4.006, -3.993, 1.321, 1.54, 1);
  r.solid("glass", -4.684, 1.139, -3.212, 0.023, 2.275, 1.541);
  r.box("chrome", -4.686, 1.139, -2.428, 0.038, 2.277, 0.034);
  vanity(r, -2.241, -3.991, 2.053, true);
  r.solid("bronzeOak", -1.136, 0.618, -3.882, 0.186, 1.236, 0.295);
  range(3, 0.241, (u) => r.box("linen", -1.136, 0.779 + u, -3.715, 0.168, 0.156, 0.164));
  // Freestanding oval tub and rim, including a recessed well and overflow.
  r.at(-0.554, -3.08, 0, () => {
    r.barrier(0, 0, 0.854, 1.737, 0, false, 0.643);
    r.oval("porcelainWhite", 0, 0.35, 0, 0.852, 0.702, 1.738);
    r.box("porcelainWhite", 0, 0.406, 0, 0.71, 0.447, 1.472);
    r.oval("chalk", 0, 0.644, 0, 0.914, 0.151, 1.789);
    r.oval("putty", 0, 0.696, 0, 0.759, 0.067, 1.571);
    r.oval("ivory", 0, 0.706, 0, 0.697, 0.054, 1.502);
    r.round("chrome", 0.401, 0.393, -0.53, 0.043, 0.827);
    r.box("chrome", 0.319, 0.802, -0.53, 0.211, 0.034, 0.053);
    r.box("linen", -0.187, 0.606, 0.849, 0.247, 0.469, 0.077);
  });
  downlights(r, -2.648, -2.711, 3, 1, 1.799, 1);
  cove(r, -2.871, -2.521, 5.639, 2.972);
  r.station("VT190", -2.931, -2.283, rad(-1));
}
function sleeping(r: Layout) {
  // Two light boxes set into a dark return above the headboard.
  r.solid("eggshell", -3.635, 1.491, -1.046, 4.42, 2.982, 0.161);
  r.solid("slat", -0.184, 1.495, -1.047, 0.418, 2.99, 0.156);
  r.box("bronzeOak", -0.925, 2.672, -1.046, 1.528, 0.627, 0.191);
  r.solid("frost", -1.646, 1.16, -0.929, 1.269, 2.32, 0.021);
  for (const u of [-2.273, -1.038]) r.box("iron", u, 1.152, -0.915, 0.028, 2.304, 0.047);
  r.at(-3.447, -0.956, 0, () => {
    r.solid("bronzeOak", 0, 1.419, 0.067, 3.772, 2.838, 0.134);
    r.box("slat", 0, 1.49, 0.153, 2.736, 2.431, 0.069);
    for (const s of [-1, 1]) {
      r.box("warm", s * 1.579, 1.413, 0.157, 0.454, 2.354, 0.064);
      r.box("warm", s * 1.582, 1.416, 0.195, 0.404, 2.301, 0.043);
      r.solid("bronzeOak", s * 1.862, 1.405, 0.232, 0.057, 2.81, 0.461);
      bedside(r, s * 1.261, 0.502, s === -1);
    }
    r.box("bronzeOak", 0, 2.648, 0.266, 3.729, 0.306, 0.527);
    bed(r, 0, 0.219, 1.942);
  });
  gather(r, -5.704, 1.589, 5.038, Q);
  armchair(r, -4.992, 0.317, -0.551, "eggshell", 0.78);
  r.solid("slat", -5.211, 0.292, 0.994, 0.555, 0.586, 0.555);
  r.box("jadeResin", -5.197, 0.649, 1.004, 0.239, 0.117, 0.169);
  r.solid("bronzeOak", -5.167, 0.363, 2.594, 1.042, 0.726, 1.666);
  armchair(r, -4.219, 2.611, -Q, "linen", 0.696);
  tv(r, -3.009, 4.102, 2.235, true);
  downlights(r, -3, 1.507, 2, 2, 2.931, 3.117);
  cove(r, -2.895, 1.568, 5.829, 5.129);
  r.station("VT188", -3.429, 2.177);
}
function parlor(r: Layout) {
  // An opening to the bedroom beside the TV cabinet, with a second
  // passage out to the drinks niche and entrance.
  r.solid("bronzeOak", 0.003, 1.49, -1.831, 0.122, 2.98, 4.642);
  r.solid("bronzeOak", 0.003, 1.49, 3.017, 0.122, 2.98, 2.271);
  r.box("bronzeOak", 0.003, 2.666, 1.184, 0.133, 0.652, 1.416);
  r.box("smokingMarble", 2.925, 0.004, -2.629, 5.78, 0.008, 3.028);
  r.solid("bronzeOak", 2.845, 1.491, -0.992, 3.098, 2.982, 0.201);
  leafDoor(r, 0.781, -4.074, 0, "bronzeOak", 1.192);
  r.solid("bronzeOak", 3.268, 1.325, -3.842, 3.438, 2.65, 0.536);
  r.solid("bronzeOak", 4.885, 0.435, -1.917, 1.621, 0.87, 0.57);
  r.box("carrara", 4.885, 0.921, -1.917, 1.661, 0.121, 0.608);
  range(3, 0.397, (y) => r.box("slat", 4.887, 1.829 + y, -2.021, 1.633, 0.042, 0.369));
  for (const u of [4.102, 4.913, 5.619]) r.box("slat", u, 1.62, -2.079, 0.033, 1.277, 0.332);
  range(4, 0.192, (u) => r.round("chalk", 4.788 + u, 1.043, -1.877, 0.099, 0.128));
  r.solid("bronzeOak", 0.31, 1.372, 2.997, 0.471, 2.744, 2.248);
  r.at(0.557, 2.973, -Q, () => tv(r, 0, 0, 2.107, true));
  r.solid("bronzeOak", 0.307, 1.371, -0.206, 0.54, 2.743, 1.389);
  r.box("ivory", 0.573, 1.322, -0.087, 0.162, 0.099, 0.032, Q);
  gather(r, 2.831, 4.036, 5.379, H);
  lounge(r, 3.256, 3.515, 3.557, "eggshell", H, false);
  r.solid("bronzeOak", 5.743, 1.442, 1.937, 0.148, 2.884, 4.254);
  lounge(r, 5.192, 1.431, 2.637, "eggshell", -Q);
  r.solid("bronzeOak", 3.889, 0.258, 1.468, 0.788, 0.516, 1.623);
  r.box("carrara", 3.889, 0.543, 1.468, 0.824, 0.059, 1.652);
  cove(r, 2.925, 1.522, 5.581, 5.126);
  downlights(r, 2.752, 1.378, 3, 2, 2.122, 3.069);
  r.station("VT189", 2.586, 1.334, Q - 0.146);
}
export function deluxe(id: string) {
  const r = chamber(id, 11.692, 8.31, 2.99, "blueWeave", [], "putty", 1.408);
  sleeping(r);
  parlor(r);
  bath(r);
  return r;
}
