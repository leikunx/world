import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { room, edge, glass, wall, windowWall, ceiling } from "./room";
import { chair, desk, table, plant, shelf, lowCupboard, lounge, monitor } from "./furniture";
import { bands, hall, arcade, leafDoor, barstool, bucket } from "./elements";

function makers() {
  const r = new Layout("065", 12.24, 10.16, 3.43, 1.38);
  room(r, "tile", "plain", ["back", "right"]);
  edge(r, "back", (w) => arcade(r, w, r.height, 5));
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
  glass(r, -4.58, 1.837, 6.17, 3.42, Q);
  shelf(r, -3.531, 1.923, 1.87, 1.344, 4, 3, "ivory", false, Q);
  plant(r, -3.95, 2.011, 2.72);
  r.solid("chalk", -3.928, 0.066, -0.649, 1.184, 0.119, 0.488, Q);
  r.box("silver", -3.928, 1.406, -0.649, 1.52, 0.982, 0.052, Q);
  r.box("ivory", -3.896, 1.406, -0.649, 1.477, 0.931, 0.01, Q);
  r.round("silver", -3.93, 0.531, -0.649, 0.055, 0.95);
  r.station("VT014", 0.372, 1.692, rad(-1.7));
  return r;
}
function robot() {
  const r = new Layout("070", 11.48, 9.02, 3.301, 1.383);
  room(r, "tile", "plain", ["front", "right", "back"]);
  hall(r, 0, -6.534, r.width, 4.048);
  for (const s of [-1, 1]) {
    const x = s * 2.955;
    glass(r, x, -4.488, 5.431, 3.286);
    pullAt(x);
    r.solid("veneer", 0, 1.65, s * 4.273, 0.851, 3.3, 0.427);
  }
  function pullAt(x: number) {
    for (const s of [-1, 1]) r.round("chrome", x + s * 0.121, 1.117, -4.414, 0.029, 0.593);
  }
  edge(r, "right", (w) => arcade(r, w, r.height, 4));
  edge(r, "back", (w) => arcade(r, w, r.height, 5));
  edge(r, "left", () => leafDoor(r, -3.513, 0.074, 0, "ivory", 0.98, true));
  r.solid("chalk", -5.275, 1.65, 0.834, 0.922, 3.3, 0.746);
  for (const s of [-1, 1]) {
    desk(r, 3.519, s * 1.324, 2.594, 1.17, "ash", Q, true);
    range(3, 0.841, (v) => {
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
  edge(r, "back", (w) => windowWall(r, w, r.height, 0.181));
  edge(r, "front", (w) => wall(r, w));
  edge(r, "left", (w) => wall(r, w));
  r.at(3.241, 0, 0, () => ceiling(r, 12.713, r.depth, r.height, "fins"));
  for (const s of [-1, 1])
    r.at(-6.341, s * 5.415, 0, () => ceiling(r, 6.573, 3.69, r.height, "plain"));
  r.box("day", -6.45, 7.7, 0, 6.66, 0.126, 7.77);
  for (const s of [-1, 1]) {
    r.box("chalk", -6.45, 5.509, s * 3.527, 6.421, 4.005, 0.21);
    r.pillar("chalk", -3.031, s * 3.184, 0.742);
  }
  r.box("chalk", -9.615, 5.531, 0, 0.243, 4.14, 7.271);
  r.pillar("chalk", -0.823, -2.86, 1.246);
  table(r, -0.823, -2.86, 2.251, "walnut", 0.367);
  for (const z of [-3.65, 0.092, 3.825]) {
    r.solid("birch", 6.73, 1.096, z, 0.662, 0.1, 3.716);
    r.barrier(6.73, z, 0.662, 3.716, 0, false, 1.146);
    for (const step of [-1, 1]) r.box("ivory", 6.73, 0.555, z + step * 1.539, 0.619, 1.054, 0.059);
    range(4, 0.889, (v) => barstool(r, 6.019, z + v, -Q));
    desk(r, -3.79, z, 3.653, 0.777, "ivory", -Q, true);
    range(3, 1.139, (v) => {
      monitor(r, -3.79, z + v, -Q);
      chair(r, -4.56, z + v, -Q, "putty");
    });
  }
  for (const z of [0.263, 3.767]) {
    table(r, 1.548, z, 0.618, "ivory", 0.59);
    bucket(r, 1.548, z + 0.761, 0, "denim");
    bucket(r, 2.248, z - 0.29, Q, "scarlet");
    bucket(r, 1.066, z - 0.733, H, "graphite");
  }
  lounge(r, -1.891, -5.13, 2.462, "linenGrey", 0, false);
  edge(r, "front", () => leafDoor(r, 0, 0.043, 0, "ivory", 1.48, true));
  r.station("VT013", 2.228, 2.151, rad(11));
  return r;
}
export function innovation(id: string) {
  switch (id) {
    case "064":
      return digital();
    case "065":
      return makers();
    case "070":
      return robot();
    default:
      throw Error(id);
  }
}
