import { digitalEntrance } from "./library-entrances";
import { append, type Wing } from "./wings";
import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { room, edge, glass, wall, ceiling } from "./room";
import { chair, desk, table, plant, shelf, lowCupboard, lounge, monitor } from "./furniture";
import { bands, partition, arcade, leafDoor, barstool, bucket } from "./elements";

function makers() {
  const r = new Layout("065", 12.24, 10.16, 3.43, 1.38);
  // The partition seen from VT014 and through the tall stools in VT013
  // is the same pane. Stop the floor on its centreline.
  const depth = 10.7,
    midpoint = 0.77;
  r.floor("tile", midpoint, 0, depth, r.depth);
  r.at(midpoint, 0, 0, () => ceiling(r, depth, r.depth, r.height, "plain"));
  r.at(midpoint, -r.depth / 2, 0, () => wall(r, depth));
  r.at(midpoint, r.depth / 2, H, () => arcade(r, depth, r.height, 5));
  edge(r, "right", (w) => arcade(r, w, r.height, 4));
  for (const x of [-2.25, 2.25]) {
    lowCupboard(r, x, -4.806, 4.15, 0.84, 0.525, "veneer");
    r.at(x, -4.878, 0, () => shelf(r, 0, 0, 4.15, 2.447, 9, 5, "oak", false), 0.861);
    for (let row = 0; row < 5; row++)
      range(9, 0.458, (u, i) => {
        if ((i + row * 3) % 4 === 0) return;
        const y = 1.053 + row * 0.482;
        if (i % 3 === 1) r.round("brass", x + u, y, -4.819, 0.151, 0.293);
        else
          r.box(
            ["teal", "ivory", "birch", "brick", "navy", "putty"][(i + row) % 6]!,
            x + u,
            y,
            -4.803,
            0.302,
            0.281,
            0.215,
          );
      });
  }
  r.solid("chalk", 0, 1.704, -4.706, 0.388, 3.408, 0.683);
  for (const s of [-1, 1]) {
    const u = s === 1 ? -0.484 : -2.92;
    desk(r, u, -1.812, 2.396, 1.201, "birch");
    for (const sign of [-1, 1])
      range(3, 0.737, (x) =>
        chair(r, u + x, -1.812 + sign * 0.927, sign > 0 ? 0 : H, "azure", "iron", true),
      );
  }
  monitor(r, 0.179, -1.615);
  r.pillar("chalk", 5.42, 0.497, 0.56);
  // Open-through divider made of square modules with scattered coloured doors.
  r.at(1.851, -1.56, -Q, () => {
    r.barrier(0, 0, 3.98, 0.45, 0, false, 1.434);
    range(9, 0.493, (v) => r.box("ivory", v, 0.708, 0, 0.039, 1.416, 0.443));
    range(4, 0.46, (v) => r.box("ivory", 0, v + 0.718, 0, 3.98, 0.036, 0.451));
    for (const [k, level, f] of [
      [1, 1, "mint"],
      [3, 0, "cobalt"],
      [4, 2, "lime"],
      [6, 1, "mint"],
    ] as const)
      r.box(f, (k - 3.5) * 0.493, 0.258 + level * 0.46, 0.215, 0.448, 0.416, 0.032);
    range(7, 0.491, (v, i) => {
      if (i % 2) r.round("scarlet", v - 0.25, 0.165, 0.037, 0.273, 0.239);
      else r.box("birch", v - 0.25, 1.109, 0, 0.295, 0.257, 0.252);
    });
  });
  for (const [x, z] of [
    [3.96, -2.435],
    [3.859, 2.523],
  ] as const) {
    table(r, x, z, 1.595, "ash");
    range(4, Q, (a) =>
      chair(r, x + Math.sin(a) * 1.031, z + Math.cos(a) * 1.031, a, "graphite", "chrome", true),
    );
  }
  desk(r, 0.931, 3.993, 2.352, 0.818, "ash", H, true);
  monitor(r, 0.931, 3.993, H);
  chair(r, 0.931, 3.263, H, "graphite", "iron", true);
  r.at(-4.58, 0, -Q, () => {
    glass(r, 0, 0, 10.16, 2.727);
    r.solid("chalk", 0, 3.18, 0, 10.16, 0.916, 0.132);
    r.sign("MAKERSPACE", 0.23, 3.063, 0.073, 1.647, 0.231, 0, "chalk");
    // The far-side script is seen in reverse through the window.
    for (const u of [-3.8, 3.72]) {
      r.sign("MAKERSPACE", u, 1.87, 0.016, 1.18, 0.169);
    }
    for (const u of [-0.428, 0.428]) {
      r.box("iron", u, 1.18, 0.009, 0.053, 2.358, 0.063);
      r.round("steel", u * 0.28, 1.12, 0.084, 0.032, 0.604);
    }
    r.box("iron", 0, 2.345, 0.023, 1.778, 0.061, 0.041);
  });
  shelf(r, -3.531, 1.923, 1.87, 1.344, 4, 3, "ivory", false, Q);
  plant(r, -3.95, 2.011, 2.72);
  r.solid("chalk", -4.244, 0.066, -2.055, 1.184, 0.119, 0.22, Q);
  r.box("silver", -4.244, 1.406, -2.055, 1.52, 0.982, 0.052, Q);
  r.box("ivory", -4.212, 1.406, -2.055, 1.477, 0.931, 0.01, Q);
  r.round("silver", -4.244, 0.531, -2.055, 0.055, 0.95);
  r.station("VT014", 0.372, 1.692, rad(-1.7));
  return r;
}
function robot() {
  const r = new Layout("070", 11.48, 9.02, 3.301, 1.383);
  room(r, "tile", "plain", ["front", "right", "back"]);
  // VT019 looks out at the resource desks. Keep the glazing in the
  // same plane from both sides; the tour does not prove a right of entry.
  r.at(0, -4.488, H, () => {
    const span = 5.313;
    for (const sign of [-1, 1]) {
      r.at(sign * 3.067, 0, 0, () => partition(r, span, 0, 1.735, false, 2.719, true));
    }
    r.solid("chalk", 0, 3.18, 0, 11.48, 0.926, 0.129);
    r.sign("INNOVATION SPACE", -4.374, 3.096, 0.073, 2.368, 0.248, 0, "chalk");
    r.sign("ROBOTIC\nLAB", -2.19, 3.096, 0.073, 1.858, 0.634, 0, "charcoal");
  });
  for (const s of [-1, 1]) {
    r.solid("veneer", 0, 1.65, s * 4.273, 0.851, 3.3, 0.427);
  }
  edge(r, "right", (w) => arcade(r, w, r.height, 4));
  edge(r, "back", (w) => arcade(r, w, r.height, 5));
  edge(r, "left", () => leafDoor(r, -3.513, 0.074, 0, "ivory", 0.98, true));
  r.solid("chalk", -5.275, 1.65, 0.834, 0.922, 3.3, 0.746);
  for (const s of [-1, 1]) {
    desk(r, 3.519, s * 1.324, 2.594, 1.17, "ash", Q, true);
    range(3, 0.706, (v) => {
      chair(r, 2.619, v + s * 1.324, -Q, "graphite", "chrome", true);
      chair(r, 4.416, v + s * 1.324, Q, "graphite", "chrome", true);
    });
  }
  bands(r, "lamp", -3.82, 3.237, -8.17, 11.352, 0.059, 0.025, -0.068, 0.843, 30);
  for (const u of [-3.31, -0.64, 1.641])
    range(3, 2.716, (v) => r.box("putty", u, 0.005, v, 0.139, 0.009, 0.128));
  r.station("VT019", -1.024, 0.227, rad(-5));
  return r;
}

function digital() {
  const r = new Layout("064", 19.2, 14.5, 3.631, 1.355);
  r.floor("porcelain", 0, 0, r.width, r.depth);
  edge(r, "right", (w) => arcade(r, w, r.height, 6));
  // The remainder of this side is the glazed robotic lab (VT013).
  r.at(-5.74, 7.25, H, () => wall(r, 7.72));
  r.at(-3.128, 7.229, H, () => leafDoor(r, 0, 0.077, 0, "ivory", 1.413, true));
  digitalEntrance(r);

  r.at(3.241, 0, 0, () => ceiling(r, 12.713, r.depth, r.height, "fins"));
  for (const s of [-1, 1])
    r.at(-6.341, s * 5.415, 0, () => ceiling(r, 6.573, 3.69, r.height, "plain"));
  // The row of terminals in VT010 is shaded by the same dark slats
  // that can be seen past the display easels in VT012.
  r.at(-6.35, 0, Q, () => {
    r.box("slat", 0, 3.658, 0, 7.142, 0.124, 6.536);
    range(56, 0.126, (u) => r.box("charcoal", u, 3.559, 0, 0.041, 0.073, 6.501));
    for (const sign of [-1, 1]) r.box("lamp", sign * 2.349, 3.507, 0, 0.097, 0.045, 5.838);
  });
  for (const s of [-1, 1]) {
    r.box("chalk", -6.45, 5.509, s * 3.527, 6.421, 4.005, 0.21);
    r.box("chalk", -3.08, 3.448, s * 3.184, 0.343, 0.377, 0.387);
  }
  r.box("chalk", -9.615, 5.531, 0, 0.243, 4.14, 7.271);
  r.at(1.233, -2.86, 0, () => {
    r.pillar("chalk", 0, 0, 1.246);
    r.barrier(0, 0, 2.312, 2.312, 0, true, 0.431);
    r.round("walnut", 0, 0.202, 0, 2.18, 0.404);
    r.round("oak", 0, 0.345, 0, 2.312, 0.071);
    r.round("graphite", 0, 0.435, 0, 2.301, 0.112);
    r.round("graphite", 0, 0.724, 0, 1.471, 0.544);
    bands(r, "black", 0, 0.982, 0, 0.695, 0.083, 0.04);
  });
  for (const z of [-3.65, 0.092, 3.825]) {
    r.solid("birch", 6.73, 1.096, z, 0.662, 0.1, 3.716);
    r.barrier(6.73, z, 0.662, 3.716, 0, false, 1.146);
    for (const step of [-1, 1]) r.box("ivory", 6.73, 0.555, z + step * 1.539, 0.619, 1.054, 0.059);
    range(4, 0.889, (v) => barstool(r, 6.019, z + v, -Q));
    const slot = z + 0.712;
    desk(r, -5.762, slot, 3.653, 0.777, "birch", -Q, true);
    range(3, 1.139, (v) => {
      monitor(r, -5.762, slot + v, -Q);
      chair(r, -6.532, slot + v, -Q, "ivory");
    });
  }
  for (const z of [0.263, 3.767]) {
    table(r, 1.548, z, 0.618, "ivory", 0.59);
    bucket(r, 1.548, z + 0.761, 0, "denim");
    bucket(r, 2.248, z - 0.29, Q, "scarlet");
    bucket(r, 1.066, z - 0.733, H, "graphite");
  }
  // Grey modular seating facing the opening, with an aisle on both sides.
  range(5, 0.489, (a) =>
    lounge(
      r,
      -2.37 + 1.37 * Math.sin(a),
      -3.765 + 1.37 * Math.cos(a),
      0.625,
      "linenGrey",
      a,
      false,
    ),
  );
  table(r, -2.68, -4.167, 0.49, "ivory", 0.585);
  lounge(r, -1.381, -4.274, 1.272, "linenGrey", 0.117, false);
  // Both ends of VT013 have a round column with a low, lit banquette.
  // The southern column is between the two groups of task chairs.
  r.at(3.775, 6.046, 0, () => {
    r.pillar("chalk", 0, 0, 0.965);
    r.barrier(0, 0, 1.71, 1.71, 0, true, 0.48);
    r.round("walnut", 0, 0.21, 0, 1.63, 0.42);
    r.round("oak", 0, 0.359, 0, 1.712, 0.076);
    r.round("graphite", 0, 0.442, 0, 1.71, 0.11);
    r.round("graphite", 0, 0.731, 0, 1.134, 0.53);
    r.round("warm", 0, 1.018, 0, 1.076, 0.043);
  });
  r.at(0.044, 6.553, H, () => {
    desk(r, 0, 0, 2.153, 0.678, "birch", 0, true);
    range(3, 0.695, (u) => chair(r, u, 0.701, 0, "ivory", "chrome", true));
  });
  r.at(4.941, -6.658, 0, () => {
    desk(r, 0, 0, 2.071, 0.67, "ivory", 0, true);
    range(3, 0.706, (u) => chair(r, u, 0.754, 0, "ivory", "chrome", true));
  });
  r.station("VT013", 2.228, 2.151, rad(11));
  return r;
}
// Register the three resource-area entrances in the same estimated frame.
// The outer corridor stays open into the gallery. Only the windows separate
// the two activities from the digital desks. Saves remain entrance-local.
export function resourceWing(id: string): Wing {
  const wings: Wing[] = [
    { layout: digital(), x: 0, z: 0, yaw: 0 },
    { layout: makers(), x: 4.52, z: -11.83, yaw: Q },
    { layout: robot(), x: 3.86, z: 11.738, yaw: 0 },
  ];
  const chosen = wings.find((wing) => wing.layout.id === id);
  if (!chosen) throw Error(id);
  for (const side of wings) if (side !== chosen) append(chosen, side);
  // Turning a quarter circle from the gallery: the near edge at -9.60
  // meets the 14.50-wide opening at the end of the exhibition.
  return { layout: chosen.layout, x: chosen.z, z: -25.524 - chosen.x, yaw: chosen.yaw + Q };
}
export function innovation(id: string) {
  return resourceWing(id).layout;
}
