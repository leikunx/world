import { halfTurn as H, quarterTurn as Q, rad, range } from "./layout";
import { board, pleats, lectern } from "./teaching";
import { metalTable, studio, exitDoor, firePoint, roundSeat } from "./studio-fixtures";
import { island, locker, panelBench, pendant, detail } from "./casework";
import { chair, monitor } from "./furniture";
import { glass } from "./room";

function darkRed() {
  const r = studio("118", 8.443, 13.864, { back: 2 }, "porcelainWhite");
  const face = "wineEnamel";
  island(r, 0, -6.477, 6.889, 0, { face, upper: "glass", ends: 1, objects: 6, screen: true });
  // The pale shelf sits above the dark work surface.
  r.box("ivory", -0.572, 0.958, -6.409, 1.599, 0.081, 0.588);
  r.at(1.054, -6.402, 0, () => monitor(r, 0, 0), 0.156);
  r.box("curtain", 2.065, 2.176, -6.722, 1.306, 1.669, 0.181);
  r.box("cabinetBlue", 2.357, 1.423, -6.318, 0.493, 0.988, 0.323);
  for (const s of [-1, 1])
    island(r, s * 3.758, -0.625, 10.94, -s * Q, {
      face,
      ends: 1,
      upper: s < 0 ? "glass" : undefined,
      objects: 9,
      screen: s < 0,
    });
  island(r, -0.769, 0.541, 7.532, Q, { face, shelving: 2, objects: 8 });
  exitDoor(r, "right", 5.997);
  r.station("VT092", 1.413, -4.651, rad(7));
  return r;
}
function blueAisle() {
  const r = studio("119", 8.847, 11.721, { back: 1 }, "iceResin");
  const face = "cabinetBlue";
  island(r, 0, 0, 7.133, Q, { face, shelving: 2, objects: 6 });
  island(r, 3.968, 0.217, 9.395, -Q, { face, ends: 1, upper: "glass", objects: 9, screen: true });
  island(r, -3.941, -0.391, 8.296, Q, { face, ends: 1, objects: 8, screen: true });
  island(r, 0.835, -5.405, 4.992, 0, { face, ends: 1, objects: 6 });
  locker(r, -2.608, -5.494, 1.786);
  locker(r, 3.859, -5.342, 0.867, -Q, "chalk");
  for (const z of [-1.043, -0.389, 1.496]) roundSeat(r, 3.281, z);
  exitDoor(r, "back", -2.284);

  r.at(-4.319, -0.325, Q, () => {
    r.box("screen", 0, 1.926, 0, 2.919, 1.223, 0.081);
    r.box("day", 0, 1.926, 0.047, 2.706, 1.131, 0.019);
  });
  // Open knee spaces at the end opposite the tall cupboards.
  metalTable(r, -3.053, 4.787, 1.678, H, false, "black", 2);
  r.station("VT093", 2.012, 1.621, rad(49));
  return r;
}

function split() {
  const r = studio("120", 10.434, 9.687, { left: 0 }, "iceResin", 3.679, "panel");
  const face = "cabinetBlue";
  for (const s of [-1, 1]) {
    island(r, 0, s * 1.945, 5.938, 0, { face, objects: 5, screen: true, seats: 2, seat: "black" });
    for (const u of [-1, 1]) pendant(r, u * 1.432, s * 1.931, 1.714);
  }
  island(r, 0.197, -4.393, 2.683, 0, { face, upper: "solid", ends: 1, objects: 3 });
  island(r, -0.462, 4.392, 5.263, H, { face, upper: "glass", ends: 1, objects: 4 });
  island(r, 4.754, 0.221, 4.881, -Q, { face, ends: 1, objects: 5 });
  for (const u of [-1, 1]) {
    exitDoor(r, "front", u * 2.544, 1.169);
    r.round("iron", 0.627 * u, 3.053, -4.426, 0.114, 1.23);
  }
  for (const u of [-0.464, 0.483]) {
    r.box("cabinetBlue", u, 1.607, -4.292, 0.439, 1.346, 0.29);
    detail(r, u, -1.807, 2, 0.919);
  }
  r.station("VT094", 0.14, -0.093, 0);
  return r;
}

function electronics() {
  const r = studio("121", 11.872, 13.457, { right: 0 }, "porcelainWhite");
  for (const z of [-4.917, -1.767, 1.383, 4.538]) {
    for (const x of [-3.186, 0.116, 3.431]) {
      if (z > 3 || (x > 2 && z < -4)) {
        island(r, x, z, 2.429, H, {
          face: "putty",
          top: "chalk",
          objects: 2,
          seats: 2,
          screen: true,
        });
        r.box("teal", x, 0.922, z + 0.324, 1.912, 0.008, 0.556);
      } else panelBench(r, x, z, 2.638);
    }
  }
  for (const u of [-3.24, 2.246]) {
    r.solid("chalk", 5.717, 1.781, u, 0.483, 3.562, 0.551);
  }
  r.at(5.809, 4.769, -Q, () => glass(r, 0, 0, 3.716, 3.378));
  for (const z of [-4.858, 4.796]) {
    r.box("iron", 5.784, 3.154, z, 0.126, 0.766, 3.827);
    range(3, 1.731, (v) => r.box("iron", 5.766, 1.393, z + v, 0.168, 2.806, 0.089));
  }
  exitDoor(r, "left", 3.534);
  r.station("VT095", 1.281, 0.035, rad(8));
  return r;
}
function draped() {
  const r = studio("122", 11.146, 10.624, { front: 4 }, "polishedTile");
  range(4, 2.779, (u) => pleats(r, u, -5.105, 1.735, "tanCurtain"));
  for (const s of [-1, 1]) {
    for (const z of [-3.155, 1.298]) panelBench(r, 4.835 * s, z, 2.722, -s * Q, z > 0);
    exitDoor(r, s > 0 ? "right" : "left", -0.927);
    exitDoor(r, "back", s * 3.552);
    locker(r, s * 4.815, 4.91, 1.155, H);
    r.box("terracotta", s * 5.494, 1.749, 0.573, 0.049, 3.381, 0.057);
  }
  panelBench(r, 0.579, -4.362, 2.405, 0, false);
  lectern(r, 0.04, 3.924, "base", "slate", 1.264);
  board(r, 0, 5.211, 3.252, 1.35, 1.679, H);
  firePoint(r, -2.175, 5.137, H);
  chair(r, 2.131, 4.847, H, "graphite");
  r.station("VT096", 0.054, -1.197, 0);
  return r;
}
export function studios(id: string) {
  switch (id) {
    case "118":
      return darkRed();
    case "119":
      return blueAisle();
    case "120":
      return split();
    case "121":
      return electronics();
    case "122":
      return draped();
    default:
      throw Error(id);
  }
}
