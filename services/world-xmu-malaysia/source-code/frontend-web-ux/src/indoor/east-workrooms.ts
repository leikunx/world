import { type Layout, quarterTurn as Q, halfTurn as H, range, rad } from "./layout";
import { island, locker, pendant, detail } from "./casework";
import { roundSeat, border, exitDoor, firePoint, studio } from "./studio-fixtures";
import { glass } from "./room";
import { monitor } from "./furniture";

function shortIslands() {
  const r = studio("144", 9.616, 8.708, { right: 0 }, "broadloom", 3.244);
  for (const s of [-1, 1]) {
    const z = s * 1.814;
    island(r, -0.193, z, 5.651, 0, { seats: 4 });
    range(4, 1.308, (u, i) => {
      r.at(u - 0.193, z, s < 0 ? 0 : H, () => {
        r.box("cobalt", 0, 0.936, 0, 0.728, 0.047, 0.703);
        r.box("ivory", 0, 1.025, 0, 0.721, 0.157, 0.683);
        r.box("chalk", 0, 1.124, -0.017, 0.726, 0.046, 0.669);
        r.box("silver", 0, 1.149, 0.09, 0.404, 0.011, 0.416);
        r.round("screen", -0.151, 1.163, -0.132, 0.187, 0.026);
        r.box(i % 2 ? "base" : "teal", 0.229, 1.151, -0.173, 0.158, 0.021, 0.112);
        r.box("navy", -0.227, 1.037, 0.343, 0.139, 0.061, 0.013);
      });
    });
    island(r, -0.085, s * 3.931, 5.647, s < 0 ? 0 : H, { ends: 1, objects: 2 });
  }
  exitDoor(r, "front", -3.861);
  exitDoor(r, "left", -1.703);
  firePoint(r, -4.703, -2.738, Q);
  glass(r, 4.669, -1.064, 5.713, r.height, -Q);
  r.station("VT127", 0.251, 0.067, 0);
  return r;
}
function enclosed(r: Layout, x: number, z: number, width: number, angle: number, panels: number) {
  r.at(x, z, angle, () => {
    island(r, 0, 0, width, 0, { ends: 1, face: "base", seats: panels * 2 });
    r.box("chalk", 0, 2.319, 0, width, 0.337, 0.772);
    r.box("sage", 0, 1.488, -0.349, width, 1.164, 0.031);
    range(panels + 1, width / panels, (t) => {
      r.box("porcelainWhite", t, 1.594, 0, 0.081, 1.396, 0.731);
      r.box("steel", t, 1.545, 0.374, 0.043, 1.251, 0.019);
    });
    range(panels, width / panels, (t, i) => {
      r.box("frost", t, 1.709, 0.286, width / panels - 0.076, 0.876, 0.018);
      r.box("steel", t, 1.261, 0.287, width / panels - 0.062, 0.043, 0.066);
      r.box("ivory", t, 2.272, 0.403, 0.62, 0.191, 0.029);
      detail(r, t, 0.012, i + 3);
    });
  });
}
function windowLane() {
  const r = studio("145", 9.144, 12.933, { front: 3 });
  for (const s of [-1, 1]) {
    island(r, 4.14 * s, 0.068, 10.997, -s * Q, {
      ends: 1,
      objects: 5,
      seats: s > 0 ? 5 : 0,
      seat: "black",
    });
    enclosed(r, s * 0.385, 0.467, 7.788, s * Q, 3);
    exitDoor(r, "back", 2.528 * s);
  }
  locker(r, -1.532, -6.151, 1.131, 0, "base");
  locker(r, 1.331, -6.151, 0.99, 0, "base");
  for (const x of [-2.475, 2.36]) r.box("silver", x, 3.318, 0.641, 0.066, 0.103, 8.674);
  r.station("VT128", 1.716, -3.773, rad(22));
  r.station("VT129", 2.261, -3.944, H);
  return r;
}
function panoramic() {
  const r = studio("146", 10.643, 9.08, { front: 0, left: 0 });
  island(r, 0.232, -2.044, 6.97, 0, { shelving: 2, objects: 3, screen: true });
  island(r, 0.137, 1.439, 7.189, 0, { shelving: 2, objects: 4, screen: true });
  for (const z of [-2.044, 1.439]) {
    roundSeat(r, 1.392, z + 1.0, "cobalt");
    border(r, 0.137, z + 0.961, 6.439, 0.617, 0, true);
    for (const x of [-2.035, 2.181]) {
      r.box("ivory", x, 1.106, z + 0.286, 0.522, 0.364, 0.529);
      r.box("graphite", x, 1.175, z + 0.556, 0.292, 0.143, 0.022);
    }
  }
  r.at(-0.624, 1.662, 0, () => monitor(r, 0, 0), 0.154);
  r.solid("blueDisplay", -3.031, 1.33, 1.372, 0.596, 0.828, 0.947);
  exitDoor(r, "right", 3.23);
  firePoint(r, 5.149, 2.366, -Q);
  r.station("VT130", 0.182, -0.323);
  r.station("VT131", -0.293, 3.356, rad(5));
  return r;
}
function columns() {
  const r = studio("147", 10.75, 12.327, { right: 3 });
  for (const z of [-1.832, 1.832])
    island(r, -0.173, z, 7.22, 0, { shelving: z > 0 ? 2 : 0, objects: 5, screen: z > 0 });
  for (const s of [-1, 1]) {
    island(r, 0.023, s * 5.728, 8.494, s > 0 ? H : 0, { ends: 1, objects: 6, screen: s > 0 });
    exitDoor(r, "left", -s * 4.413);
    pendant(r, 1.293 * s, -1.899, 1.769);
    r.box("silver", 2.917 * s, 2.112, -1.71, 0.074, 1.261, 0.097);
    border(r, 2.843 * s, 2.81, 0.622, 0.614, 0, true);
  }
  enclosed(r, -4.907, 0.018, 3.764, Q, 2);
  island(r, 4.925, -3.14, 4.31, -Q, { ends: 1, objects: 2 });
  r.box("cabinetBlue", 1.762, 1.612, 1.948, 0.675, 1.388, 0.761);
  r.box("chrome", 1.762, 2.304, 1.948, 0.714, 0.029, 0.795);
  r.box("cabinetBlue", 4.724, 1.382, -1.493, 0.465, 0.926, 0.891);
  r.station("VT132", 2.569, 3.885, rad(39));
  r.station("VT133", 0.294, -0.073, rad(8));
  return r;
}
function entryLane() {
  const r = studio("148", 10.178, 9.977, { back: 3 });
  island(r, 0.541, -0.081, 6.194, Q, { objects: 6, shelving: 2, seats: 5 });
  for (const s of [-1, 1]) {
    island(r, 4.67 * s, 0.534, 7.819, -s * Q, { ends: 1, objects: 6, screen: true });
    border(r, s * 4.081, 0.639, 0.49, 7.429, 0, s > 0);
  }
  exitDoor(r, "front", -0.381, 0.908, true);
  firePoint(r, -2.049, -4.843);
  border(r, 1.509, -2.334, 0.647, 1.273, 0, true);
  r.box("ivory", 0.578, 1.242, -2.589, 1.271, 0.612, 0.696);
  r.box("slate", 0.579, 1.341, -2.951, 1.178, 0.208, 0.02);
  r.station("VT134", -2.926, -3.531, rad(-74));
  return r;
}

export function eastWorkroom(id: string) {
  switch (id) {
    case "144":
      return shortIslands();
    case "145":
      return windowLane();
    case "146":
      return panoramic();
    case "147":
      return columns();
    case "148":
      return entryLane();
    default:
      throw Error(id);
  }
}
