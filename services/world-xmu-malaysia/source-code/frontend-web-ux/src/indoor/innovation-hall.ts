import { gallery } from "./exhibition";
import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { room, edge, glass, wall, windowWall, ceiling } from "./room";
import { chair, desk, table, plant, shelf, lowCupboard, lounge, monitor } from "./furniture";
import { bands, partition, arcade, drapes, printer, leafDoor, bucket } from "./elements";

function office() {
  const r = new Layout("062", 7.8, 10.5, 3.09, 1.36);
  room(r, "tile", "plain", ["front", "right"]);
  edge(r, "front", (w) => partition(r, w, -0.46, 2.252, true, r.height, true));
  r.sign("IT OFFICE", 1.475, 1.902, -5.289, 1.021, 0.194, H, "iron");
  // Glass reads in reverse from the inside. The lettering is on the entry side.
  for (const u of [-0.482, 0.482]) {
    r.box("brick", u + 1.428, 2.018, -5.296, 0.086, 0.495, 0.018);
    r.box("brass", u + 1.428, 2.114, -5.308, 0.059, 0.074, 0.007);
  }
  edge(r, "right", (w) => arcade(r, w, r.height, 4));
  for (const z of [-1.804, 1.15, 4.311]) drapes(r, 3.659, z, 1.42, r.height, -Q);
  shelf(r, -2.379, -5.061, 1.536, 1.46, 4, 4, "maple", false, 0, 0.39);
  r.solid("chalk", -2.721, 2.304, -5.063, 2.319, 1.569, 0.404);
  for (const [x, y] of [
    [-2.62, 0.468],
    [-1.799, 0.816],
    [-1.791, 0.12],
  ] as const)
    range(3, 0.028, (v, i) =>
      r.box(i === 1 ? "putty" : "ivory", x, y + v, -4.902, 0.315, 0.026, 0.269),
    );
  r.box("carpet", -0.488, 0.009, -4.665, 1.65, 0.015, 0.889);
  lounge(r, 2.279, -4.72, 2.563, "linenGrey", H, false);
  r.oval("brick", 2.275, 0.681, -4.975, 2.518, 0.528, 0.199);
  r.solid("walnut", 2.449, 0.216, -3.691, 1.41, 0.421, 0.552);
  table(r, 3.619, -4.08, 0.484, "putty", 0.62);
  printer(r, 3.438, -2.402, -Q);
  lowCupboard(r, 0.246, 4.945, 2.98, 1.829, 0.559, "oak", H);
  range(6, 0.48, (u) => r.box("screen", u + 0.246, 1.292, 4.65, 0.389, 0.762, 0.021));
  edge(r, "left", () => leafDoor(r, -3.891, 0.049, 0, "ivory", 1.054, true));
  for (const s of [-1, 1]) {
    const x = s * 2.362;
    range(3, 1.64, (z) => {
      const centre = z + 1.224;
      desk(r, x, centre, 2.331, 0.762, "birch", 0, true);
      r.solid("mint", x, 0.671, centre - 0.382, 2.281, 0.993, 0.047);
      r.box("lime", x, 0.986, centre - 0.397, 2.269, 0.365, 0.056);
      r.box("birch", x, 0.768, centre - 0.402, 2.33, 0.061, 0.124);
      for (const sign of [-1, 1])
        r.box("silver", x + sign * 1.12, 0.61, centre - 0.38, 0.046, 1.22, 0.071);
      r.box("silver", x, 1.195, centre - 0.38, 2.309, 0.047, 0.07);
      monitor(r, x - s * 0.443, centre);
      chair(r, x - s * 0.49, centre + 0.716, rad(s * 6), "graphite", "iron", true);
      r.box("oak", x + s * 0.67, 0.863, centre, 0.197, 0.193, 0.268);
      r.box("chalk", x + s * 0.67, 0.989, centre - 0.01, 0.168, 0.105, 0.163);
    });
  }
  bands(r, "lamp", 0.55, 3.016, -2.722, 4.93, 0.066, 0.021, -1.034, 1.008, 47);
  r.station("VT011", -0.156, -3.756, rad(4));
  return r;
}
// VT015 looks almost squarely at the copier bank at panorama azimuth
// 154 degrees. The tables and IT office are on the same wall, not at
// right angles. +u points towards the help desk, +v towards the copiers.
const bearing = rad(51),
  wallFace = 3.89,
  officeU = 3.64;
function printing() {
  const r = new Layout("066", 15.94, 13.71, 3.591, 1.45);
  r.at(1.476, 0.132, bearing, () => {
    // The floor continues into the gallery without a seam. The terminal
    // bay projects past the main entrance, behind the glazed return.
    const right = 8.08,
      rear = -5.386,
      bayWidth = wallFace - rear;
    r.floor("tile", (right - 0.226) / 2, (wallFace + rear) / 2, right + 0.226, bayWidth);
    r.at(0.375, (wallFace + rear) / 2, 0, () => ceiling(r, 15.41, bayWidth, r.height, "fins"));
    r.at(right, (wallFace + rear) / 2, -Q, () => windowWall(r, bayWidth, r.height, 0.133));
    r.at((right - 0.226) / 2, rear, 0, () => windowWall(r, right + 0.226, r.height, 0.12));
    // Hide the soffit gap above the service bay where the ceiling changes level.
    r.box("chalk", -7.325, 3.893, (wallFace + rear) / 2, 0.246, 0.682, bayWidth + 0.213);
    r.box("chalk", -3.791, 3.893, rear, 7.525, 0.682, 0.238);
    r.at(0, wallFace, H, () => {
      // The office partition occupies this opening. A lintel closes the
      // height difference between the striped ceiling and the workroom.
      r.solid("chalk", -officeU, 3.341, -0.062, 7.8, 0.502, 0.124);
      r.at(3.966, 0, 0, () => wall(r, 7.412, "chalk"));
      r.at(-7.81, 0, 0, () => wall(r, 0.54, "chalk"));
      // Narrow utility door seen just to the left of the row of copiers.
      r.solid("chalk", -0.694, 1.548, 0.046, 1.91, 3.095, 0.092);
      leafDoor(r, -1.196, 0.097, 0, "putty", 0.839);
      r.sign("LIFT", 5.687, 2.644, 0.011, 0.623, 0.204, 0, "iron");
      leafDoor(r, 5.687, 0.045, 0, "putty", 1.347, true);
      r.box("steel", 5.687, 1.105, 0.087, 0.014, 2.21, 0.012);
      for (const t of [-1, 1]) {
        r.box("slate", 5.687 + t * 0.189, 1.621, 0.086, 0.129, 0.397, 0.012);
        r.box("curtain", 5.687 + t * 0.189, 1.621, 0.093, 0.103, 0.372, 0.009);
      }
    });
    range(3, 0.782, (u) => printer(r, u - 0.406, 3.393, H));
    r.box("silver", -0.406, 1.478, 3.779, 0.311, 0.221, 0.028);
    r.box("ivory", -0.406, 1.478, 3.754, 0.26, 0.168, 0.014);
    lounge(r, -3.262, 3.507, 3.388, "maple", 0, false);
    r.box("birch", -3.262, 0.721, 3.847, 3.464, 0.673, 0.079);
    r.box("carpet", -3.262, 0.501, 3.471, 3.407, 0.127, 0.644);
    // VT015 shows the white column on the end of a short glazed
    // return. The four terminals face across the lobby. VT011 looks
    // along this rail from inside the office, with the column on the left.
    glass(r, 0.957, -5.172, 3.588, 3.564);
    glass(r, 2.751, -2.996, 4.352, 3.564, Q);
    glass(r, 5.416, -0.82, 5.33, 3.564);
    r.pillar("chalk", -0.837, -5.172, 1.232);
    r.round("ivory", -0.837, 0.078, -5.172, 1.295, 0.156);
    plant(r, -1.946, -4.897, 1.918);

    r.at(2.304, -2.997, -Q, () => {
      desk(r, 0, 0, 3.112, 0.593, "walnut");
      range(4, 0.724, (u) => {
        r.box("iron", u, 0.822, 0.003, 0.429, 0.095, 0.219);
        r.box("graphite", u, 0.989, -0.078, 0.079, 0.318, 0.061);
        r.box("iron", u, 1.223, -0.022, 0.619, 0.374, 0.082);
        r.box("putty", u, 1.223, 0.025, 0.571, 0.33, 0.018);
        r.box("navy", u, 1.345, 0.041, 0.57, 0.056, 0.009);
        range(4, 0.043, (v) => r.box("steel", u, 1.18 + v, 0.054, 0.409, 0.009, 0.004));
      });
    });
    // A pair of pale tables with a three-seat line against the screens.
    r.at(3.754, -1.645, -Q, () => helpDesk(r));
    for (const [x, z, a] of [
      [-2.41, -0.833, -0.244],
      [-3.55, -0.223, -0.716],
      [-4.167, 1.051, -Q],
      [-4.11, 2.035, -Q],
      [-6.726, -0.913, 0],
      [-6.718, -3.647, 0],
    ] as const)
      lounge(r, x, z, 1.057, "linenGrey", a, false);
    table(r, -3.066, 1.009, 0.592, "ivory", 0.545);
    plant(r, -7.391, 3.135, 1.995);
  });
  r.station("VT015", 1.476, 0.132, rad(25));
  return r;
}
function helpDesk(r: Layout) {
  for (const [x, w] of [
    [2.754, 1.246],
    [4.014, 1.25],
  ] as const) {
    desk(r, x, -1.732, w, 0.631, "maple");
    for (const u of [-1, 1])
      r.box("ivory", x + u * (w / 2 - 0.063), 0.049, -1.732, 0.047, 0.046, 0.624);
    r.solid("birch", x, 0.996, -2.852, w - 0.073, 1.609, 0.038);
    for (const u of [-1, 1])
      r.box("steel", x + u * (w / 2 - 0.027), 0.955, -2.852, 0.036, 1.881, 0.051);
    r.box("graphite", x, 1.814, -2.852, w - 0.027, 0.024, 0.045);
    for (const dx of x > 3 ? [-0.265, 0.242] : [0]) {
      r.box("ivory", x + dx, 1.455, -2.827, 0.372, 0.224, 0.005);
      for (let k = 0; k < 4; k++)
        r.box("steel", x + dx, 1.43 + k * 0.027, -2.821, 0.292 - k * 0.014, 0.007, 0.002);
    }
  }
  for (const x of [2.48, 3.076, 4.04])
    chair(r, x, -2.366, H, "graphite", x > 3.5 ? "iron" : "silver", x > 3.5);
  r.box("putty", 3.346, 0.862, -1.545, 0.186, 0.205, 0.023, 0, -0.13);
  r.box("ivory", 3.346, 0.884, -1.527, 0.156, 0.143, 0.012, 0, -0.13);
  r.box("navy", 4.07, 0.777, -1.714, 0.179, 0.031, 0.136);
  r.at(4.724, -2.281, -Q, () => {
    shelf(r, 0, 0, 0.857, 1.868, 2, 4, "birch", false, 0, 0.409);
    range(2, 0.411, (u, j) => {
      r.box("glass", u, 1.224, 0.212, 0.337, 1.092, 0.01);
      r.box("oak", u, 0.351, 0.214, 0.398, 0.604, 0.035);
      for (let k = 0; k < 3; k++)
        r.box(j ? "printSepia" : "printNight", u, 0.764 + 0.423 * k, 0.022, 0.236, 0.145, 0.205);
    });
  });
}

function tea() {
  const r = new Layout("069", 11.7, 7.34, 3.17, 1.362);
  room(r, "tile", "plain", ["left", "right", "back"]);
  edge(r, "right", (w) => arcade(r, w, r.height, 3));
  edge(r, "back", (w) => arcade(r, w, r.height, 5));
  const cx = 1.014;
  lowCupboard(r, cx, -3.315, 7.02, 0.932, 0.642, "veneer");
  r.at(cx, -3.444, 0, () => shelf(r, 0, 0, 7.024, 2.102, 12, 5, "oak", false), 0.975);
  r.solid("chalk", -3.964, 1.579, -3.201, 3.767, 3.158, 0.924);
  lowCupboard(r, 1.352, -1.825, 5.644, 0.933, 1.073, "birch");
  r.round("steel", -0.901, 0.968, -1.851, 0.417, 0.024);
  r.round("chrome", -0.901, 1.128, -2.058, 0.021, 0.345);
  r.box("chrome", -0.901, 1.29, -1.982, 0.023, 0.023, 0.19);
  r.box("chalk", -0.212, 1.213, -1.921, 0.556, 0.521, 0.445);
  r.box("black", -0.212, 1.219, -1.689, 0.389, 0.312, 0.048);
  range(2, 1.632, (x, i) => {
    const u = x + 1.596;
    r.solid("charcoal", u, 1.035, 1.539, 1.435, 2.063, 0.86);
    r.box("lamp", u, 1.904, 1.092, 1.336, 0.23, 0.042);
    r.box("screen", u - 0.161, 1.198, 1.102, 0.954, 1.077, 0.031);
    range(4, 0.244, (v, j) => {
      range(6, 0.143, (dx, k) => {
        r.round(
          ["sun", "teal", "ivory", "azure", "scarlet"][(i + j * 3 + k) % 5]!,
          u + dx - 0.163,
          1.178 + v,
          1.06,
          0.099,
          0.181,
        );
      });
      r.box("silver", u - 0.17, 1.067 + v, 1.063, 0.906, 0.02, 0.086);
    });
    r.box("glass", u - 0.162, 1.136, 1.001, 0.967, 1.076, 0.02);
    r.box("rubber", u, 0.432, 1.097, 0.896, 0.199, 0.024);
    r.box("steel", u + 0.505, 1.144, 1.077, 0.116, 0.438, 0.048);
  });
  for (const [x, z] of [
    [-2.068, 1.74],
    [-4.521, 1.74],
  ] as const) {
    table(r, x, z, 0.82, "putty", 0.641);
    bucket(r, x - 0.741, z, -Q, "brick");
    bucket(r, x + 0.757, z, Q);
  }
  // VT018 at the lounge end has a seat in front of the return wall.
  // Leave the gap alongside it open toward the exhibition.
  table(r, -5.609, -0.631, 0.731, "ivory", 0.559);
  bucket(r, -6.34, -0.322, -Q, "denim");
  bucket(r, -4.944, 0.154, Q, "brick");
  glass(r, -5.838, 2.995, 1.349, r.height, Q);
  r.box("chalk", -5.878, 3.684, 0, 0.117, 1.049, 7.34);
  r.round("silver", -5.614, 0.378, -2.295, 0.431, 0.756);
  r.barrier(-5.614, -2.295, 0.431, 0.431, 0, true, 0.756);
  r.round("iron", -5.614, 0.757, -2.295, 0.33, 0.01);
  r.station("VT018", -1.861, -0.637, rad(-2));
  return r;
}

// Registration in the atrium frame, in estimated metres. No site survey
// is implied. Each entrance keeps its existing local camera and save frame.
type Wing = { layout: Layout; x: number; z: number; yaw: number };

function append(base: Wing, other: Wing) {
  const r = base.layout;
  const dx = other.x - base.x,
    dz = other.z - base.z;
  const c = Math.cos(base.yaw),
    s = Math.sin(base.yaw);
  const turn = other.yaw - base.yaw;
  r.at(c * dx - s * dz, s * dx + c * dz, turn, () => {
    for (const p of other.layout.pieces) {
      const piece = r.piece(p.form, p.finish, p.x, p.y, p.z, p.w, p.h, p.d, p.yaw, p.pitch, p.roll);
      if (p.text) piece.text = p.text;
    }
    for (const obstacle of other.layout.stops) {
      const { x, z, w, d, yaw, round, top, bottom } = obstacle;
      r.barrier(x, z, w, d, yaw, round, top, bottom);
    }
    for (const surface of other.layout.levels)
      r.levels.push({ ...surface, ...r.point(surface.x, surface.z), yaw: surface.yaw + turn });
  });
}

export function innovationHall(id: string) {
  const hall = gallery(id === "063" ? "063" : "061"),
    printerHall = printing(),
    work = office();
  const x = -10.69,
    z = 16.15;
  const yaw = -Q - bearing;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const station = printerHall.stations[0]!;
  const wings: Wing[] = [
    { layout: hall, x: 0, z: 0, yaw: 0 },
    {
      layout: printerHall,
      x: x - c * station.x - s * station.z,
      z: z + s * station.x - c * station.z,
      yaw,
    },
    { layout: work, x: x - wallFace - work.depth / 2, z: z + officeU, yaw: -Q },
    { layout: tea(), x: 20.43, z: 12.254, yaw: 0 },
  ];
  const chosen = wings.find((wing) => wing.layout.id === id);
  if (!chosen) throw Error("Unknown first floor entrance " + id);
  for (const wing of wings) if (wing !== chosen) append(chosen, wing);
  chosen.layout.galleryShader = hall.galleryShader;
  return chosen.layout;
}
