import { type Layout, halfTurn as H, quarterTurn as Q, range, rad } from "./layout";
import { island, locker, detail, pendant } from "./casework";
import { border, studio, exitDoor, metalTable, firePoint } from "./studio-fixtures";
import { chair, monitor } from "./furniture";
import { glass } from "./room";

// All coordinates are visual estimates in the individual panorama group.
// The displays and objects are non-interactive, unlabelled silhouettes.
function tallDisplay(r: Layout, x: number, z: number, w: number, yaw: number, open = false) {
  r.at(x, z, yaw, () => {
    island(r, 0, 0, w, 0, { ends: 1, face: "chalk" });
    r.solid("chalk", 0, 2.372, -0.023, w, 0.422, 0.771);
    r.box(open ? "haze" : "slate", 0, 1.546, -0.313, w - 0.031, 1.247, 0.042);
    for (const s of [-1, 1]) {
      r.solid("chalk", s * (w * 0.5 - 0.041), 1.541, 0, 0.082, 1.253, 0.755);
      r.round("chrome", s * (w * 0.5 - 0.097), 1.559, 0.342, 0.026, 1.188);
    }
    r.box("glass", 0, 1.667, 0.298, w - 0.142, 0.964, 0.012);
    r.box("putty", 0, 1.183, 0.319, w - 0.131, 0.047, 0.055);
    range(6, 0.046, (y) => r.box("silver", 0, 2.359 + y, 0.37, w * 0.846, 0.012, 0.017));
    r.box("lamp", 0, 2.157, 0.083, w - 0.214, 0.024, 0.096);
    r.box("steel", 0, (r.height + 2.573) * 0.5, -0.106, 0.354, r.height - 2.573, 0.312);
    range(3, w / 3, (v, i) => detail(r, v, 0, i + 5));
  });
}

function longBay() {
  const r = studio("127", 7.914, 10.873, { back: 2 }, "porcelainWhite");
  island(r, 0, 0.121, 6.539, Q, { shelving: 2, seats: 4, objects: 5, screen: true });
  island(r, 3.562, -0.417, 8.576, -Q, { ends: 1, top: "ivory", objects: 4 });
  island(r, -3.581, -1.725, 4.994, Q, { ends: 1, face: "chalk", objects: 3 });
  tallDisplay(r, -3.541, 2.624, 2.761, Q);
  island(r, -2.514, -5.028, 2.717, 0, { ends: 1, screen: true });
  locker(r, 0.072, 5.111, 1.749, H);
  for (const s of [-1, 1]) metalTable(r, 2.393 * s, 4.978, 2.427, H);
  exitDoor(r, "front", 0.367, 0.931, true);
  r.station("VT102", -1.63, 2.311, rad(-34));
  r.station("VT103", 1.66, -2.19, rad(149));
  return r;
}

function pairedRows() {
  const r = studio("128", 10.282, 11.446, { front: 2 });
  for (const s of [-1, 1]) {
    island(r, s * 1.847, -0.204, 6.288, Q, { seats: 5, objects: 6, shelving: s > 0 ? 2 : 0 });
    for (const t of [-1, 1]) border(r, s * 1.847 + 0.964 * t, -0.204, 0.715, 5.984, 0, true);
    r.box("warningTape", s * 1.847, 0.004, 3.059, 3.283, 0.006, 0.051);
  }
  island(r, 0, -5.291, 8.623, 0, { ends: 1, objects: 9, screen: true });
  tallDisplay(r, 4.709, -1.692, 2.675, -Q);
  island(r, -4.712, 0.423, 5.116, Q, { ends: 1, upper: "glass", objects: 4 });
  exitDoor(r, "left", 3.529, 0.877, true);
  for (const z of [-3.968, -3.09]) {
    r.box("charcoal", -5.024, 1.097, z, 0.034, 2.15, 0.841);
    r.box("silver", -4.991, 1.035, z < -3.5 ? -3.637 : -3.421, 0.032, 0.354, 0.029);
  }
  exitDoor(r, "back", -0.556, 0.927, true);
  firePoint(r, -1.491, 5.596, H);
  pendant(r, 1.875, -2.819);
  r.station("VT104", -3.633, 1.737, rad(-61));
  r.station("VT105", 0.079, -1.891, rad(70));
  return r;
}

function partition() {
  const r = studio("129", 8.826, 10.138, {});
  r.box("navy", -0.764, 1.713, -4.992, 6.794, 3.423, 0.054);
  glass(r, -0.764, -4.929, 6.794, 3.406);
  for (const s of [-1, 1]) {
    const x = -0.839 + s * 1.011;
    metalTable(r, x, -4.436, 1.966, 0, true);
    chair(r, x + 0.093, -3.754, 0, "mesh");
    island(r, s * 4.016, 0.137, 7.885, -s * Q, { ends: 1, objects: 5, screen: true });
    border(r, s * 0.975, 0, 0.643, 4.584, 0, true);
  }
  island(r, 0, 0, 4.879, Q, { seats: 4, objects: 5, shelving: 2 });
  r.box("steel", 4.385, 1.694, 0.332, 0.023, 1.095, 2.884);
  r.box("ivory", 4.344, 1.694, 0.332, 0.034, 1.037, 2.801);
  range(3, 0.492, (t, i) =>
    r.box(i === 0 ? "printRose" : "printBlue", 4.311, 1.683, t, 0.011, 0.569, 0.422),
  );
  exitDoor(r, "back", -1.973);
  r.box("ivory", -1.432, 1.676, 5.046, 2.979, 1.113, 0.032);
  range(4, 0.624, (u, i) =>
    r.box(i % 2 ? "printSun" : "printBlue", u - 1.432, 1.708, 5.016, 0.472, 0.771, 0.016),
  );
  firePoint(r, 3.674, -4.945);
  r.station("VT106", -1.981, 2.813, rad(-42));
  r.station("VT107", 1.792, -2.864, rad(150));
  return r;
}

function windowAisle(id: string) {
  const r = studio(id, 8.363, 11.585, { front: 2 });
  const blue = id === "131",
    rack = id === "132";
  island(r, 0, -0.072, 6.502, Q, { shelving: 2, seats: 5, objects: 6 });
  for (const s of [-1, 1]) border(r, 0.981 * s, -0.072, 0.727, 6.244, 0, true);
  exitDoor(r, "back", -0.974, 1.026, !blue);
  firePoint(r, -0.805, 5.663, H);
  if (blue) {
    island(r, 3.773, -0.627, 8.949, -Q, { ends: 1, objects: 7, screen: true, seats: 4 });
    r.box("blueDisplay", 4.149, 1.892, 1.91, 0.038, 1.165, 3.386);
    r.at(3.694, 2.122, -Q, () => monitor(r, 0, 0), 0.154);
    for (const z of [-0.544, 2.048]) tallDisplay(r, -3.749, z, 2.561, Q, true);
    island(r, -3.736, -3.523, 3.183, Q, { ends: 1, objects: 2 });
    island(r, -0.281, -5.347, 6.783, 0, { ends: 1, objects: 6 });
    island(r, -2.278, 5.306, 2.706, H, { ends: 1, objects: 1 });
    r.station("VT110", 2.067, 2.019, -Q);
    r.station("VT111", -2.013, 0.919, -Q);
  } else {
    island(r, 3.786, rack ? 1.746 : -1.746, 6.967, -Q, {
      ends: 1,
      upper: rack ? "shelf" : "glass",
      objects: 6,
      screen: true,
    });
    tallDisplay(r, 3.742, rack ? -3.444 : 3.444, 2.89, -Q);
    r.solid("ivory", 3.889, 1.785, rack ? -1.884 : 1.884, 0.612, 3.57, 0.257);
    island(r, -3.752, 0.049, 9.884, Q, {
      ends: 1,
      upper: rack ? "shelf" : "solid",
      objects: 8,
      screen: !rack,
    });
    island(r, 2.858, 5.335, 1.951, H, { ends: 1, objects: 1, screen: true });
    if (rack) {
      r.at(3.915, -0.467, -Q, () => {
        r.box("chalk", 0, 2.236, 0, 2.489, 0.763, 0.393);
        range(5, 0.49, (u) => r.box("putty", u, 2.241, 0.218, 0.475, 0.736, 0.042));
      });
      for (const z of [-2.7, -1.582, -0.448]) {
        r.box("ochre", -3.681, 1.158, z, 0.401, 0.493, 0.638);
        r.box("sun", -3.686, 1.409, z, 0.428, 0.037, 0.66);
      }
      r.station("VT112", 2.093, -1.881, -Q);
      r.station("VT113", -1.872, -0.37, -Q);
    } else {
      chair(r, -2.824, -2.813, Q, "mesh");
      metalTable(r, 0.721, -4.536, 2.938, 0, false, "black");
      r.box("lime", 0.416, 0.773, -4.471, 1.168, 0.018, 0.456);
      r.station("VT108", 2.136, 1.634, -Q);
      r.station("VT109", -1.942, -2.006, Q + 0.31);
    }
  }
  return r;
}

function greenGallery() {
  const r = studio("133", 13.711, 10.604, {}, "jadeResin", 4.165, "open");
  for (const x of [-4.461, -2.372, -0.526]) {
    const h = x < -4 ? 1.101 : 1.368;
    r.solid("putty", x, h / 2, -4.432, 1.414, h, 1.078);
    r.box("steel", x, h + 0.029, -4.444, 1.468, 0.056, 1.093);
    r.box("black", x + 0.382, h + 0.389, -4.527, 0.061, 0.749, 0.052);
    r.box("screen", x + 0.411, h + 0.547, -4.491, 0.473, 0.347, 0.055);
    detail(r, x - 0.235, -4.376, 8, h + 0.059);
    r.box("silver", x, 2.016, -5.258, 0.017, 1.832, 0.018);
  }
  island(r, 4.117, 1.479, 4.513, -Q, { ends: 1, top: "chalk", objects: 2 });
  for (const z of [0.211, 2.828]) {
    r.round("chrome", 4.113, 2.424, z, 0.187, 3.02);
    r.round("silver", 4.113, 1.362, z, 0.256, 0.236);
  }
  r.solid("chalk", -0.896, 2.081, 4.997, 0.553, 4.162, 0.615);
  exitDoor(r, "right", 0.362);
  exitDoor(r, "back", 2.897);
  for (const x of [0.133, 0.747]) chair(r, x, 4.741, H, "brick");
  r.box("navy", -6.822, 1.686, -0.585, 0.053, 1.327, 3.976);
  r.box("frost", -6.781, 1.688, -0.585, 0.031, 1.211, 3.824);
  r.station("VT114", -2.392, -0.63, 0);
  return r;
}
export function materialsWing(id: string) {
  switch (id) {
    case "127":
      return longBay();
    case "128":
      return pairedRows();
    case "129":
      return partition();
    case "130":
    case "131":
    case "132":
      return windowAisle(id);
    case "133":
      return greenGallery();
    default:
      throw Error(id);
  }
}
