import { Layout, range, halfTurn as H, quarterTurn as Q, rad } from "./layout";
import { edge, windowWall, wall, glass, pull } from "./room";
import { table, chair } from "./furniture";
import { bands, leafDoor } from "./elements";

// Local plans read from VT163–165, 167 and 168. +Z leads away from the
// serving line to the dining area. Counter signs only describe their form.
const orange = "#dc552d",
  tangerine = "#e78137";
function beechSeat(r: Layout, x: number, z: number, angle: number, brown: boolean) {
  r.at(x, z, angle, () => {
    const wood = brown ? "walnut" : "maple";
    r.barrier(0, 0.011, 0.444, 0.478, 0, false, 0.905);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1])
        r.box("chrome", 0.18 * side, 0.223, end * 0.172, 0.024, 0.445, 0.026, 0, end * -0.08);
      r.box("iron", 0.18 * side, 0.431, 0.01, 0.029, 0.031, 0.438);
    }
    r.box(wood, 0, 0.461, 0, 0.453, 0.042, 0.436);
    r.box(wood, 0, 0.598, 0.212, 0.459, 0.284, 0.033, 0, 0.139);
    for (const t of [-1, 1]) r.box(wood, t * 0.146, 0.811, 0.241, 0.167, 0.169, 0.033, 0, 0.147);
    r.box(wood, 0, 0.878, 0.249, 0.452, 0.049, 0.033, 0, 0.147);
  });
}
function atTable(r: Layout, style: string) {
  const bench = style === "161" || style === "164",
    brown = style === "162";
  const w = 3.264,
    top = bench ? "ivory" : brown ? "walnut" : "maple";
  for (const t of [-1, 1]) {
    r.solid(top, t * 0.817, 0.745, 0, 1.628, 0.056, 0.79);
    r.box("iron", t * 0.817, 0.697, 0, 1.628, 0.059, 0.642);
    for (const s of [-1, 1]) {
      const x = t * 1.386;
      r.box(bench ? "silver" : "iron", x, 0.358, s * 0.287, 0.062, 0.72, 0.06);
      if (!bench) continue;
      r.box("silver", x, 0.217, s * 0.477, 0.054, 0.073, 0.616);
      r.box("silver", x, 0.345, s * 0.705, 0.053, 0.294, 0.065);
      r.box("steel", x, 0.573, s * 0.85, 0.064, 0.662, 0.044, 0, -s * 0.14);
    }
  }
  for (const s of [-1, 1]) {
    if (!bench) {
      range(5, 0.64, (u) => beechSeat(r, u, s * 0.58, s > 0 ? 0 : H, brown));
      continue;
    }
    const fabric = style === "164" ? tangerine : orange;
    r.solid(fabric, 0, 0.446, s * 0.642, w, 0.05, 0.376);
    r.solid(fabric, 0, 0.725, s * 0.847, w, 0.293, 0.047);
    r.box("steel", 0, 0.406, s * 0.635, w, 0.045, 0.261);
  }
}
// Dense colour bands, circular plates and short lines stand in for dishes
// and prices. No unverified text, photographs or invented stall numbers.
function counter(r: Layout, bays: number) {
  const pitch = (r.width - 0.36) / bays;
  range(bays, pitch, (x, i) =>
    r.at(x, -r.depth / 2 + 2.014, 0, () => {
      const colour = ["burgundy", "navy", "ivory", "teal", "merbau", "chalk", "green"][i % 7]!;
      const fill = colour === "burgundy" ? "#7b2729" : colour === "green" ? "#385635" : colour;
      r.solid(i % 3 === 0 ? "oak" : "putty", 0, 0.492, 0, pitch - 0.044, 0.984, 0.821);
      r.box("black", 0, 0.986, 0.007, pitch - 0.011, 0.072, 0.908);
      r.box("steel", 0, 0.095, 0.395, pitch - 0.039, 0.19, 0.05);
      if (i % 2 === 0) {
        r.box("glass", 0, 1.325, 0.344, pitch - 0.248, 0.602, 0.012);
        for (const s of [-1, 1])
          r.box("steel", s * (pitch / 2 - 0.123), 1.326, 0.351, 0.022, 0.606, 0.037);
        r.box("steel", 0, 1.622, 0.246, pitch - 0.218, 0.034, 0.281);
      }
      r.box("porcelain", 0, 1.083, -1.188, pitch - 0.12, 2.149, 1.404);
      r.box("slate", 0, 1.563, -0.445, pitch - 0.26, 0.808, 0.114);
      range(5, 0.431, (u) => {
        r.box("silver", u, 1.054, 0.019, 0.389, 0.123, 0.281);
        r.box("iron", u, 1.118, 0.019, 0.339, 0.008, 0.24);
      });
      for (const s of [-1, 1])
        r.box("chalk", s * pitch * 0.5, r.height * 0.5, 0.135, 0.124, r.height, 0.566);
      r.box("black", 0, 2.516, 0.175, pitch - 0.08, 1.188, 0.21);
      r.box(fill, 0, 2.518, 0.292, pitch - 0.133, 1.109, 0.039);
      r.box("lamp", 0, 1.933, 0.202, pitch - 0.111, 0.023, 0.186);
      range(5, (pitch - 0.3) / 5, (u, j) => {
        const ink = ["ivory", "chalk"].includes(fill) ? "walnut" : "ivory";
        r.round(ink, u, 2.407, 0.32, 0.402, 0.026, Q);
        r.round(
          ["brick", "ochre", "leaf", "peach", "leather"][(j + i) % 5]!,
          u,
          2.406,
          0.34,
          0.323,
          0.022,
          Q,
        );
        r.box(ink, u, 2.121, 0.322, 0.301, 0.032, 0.015);
        r.box(ink, u, 2.052, 0.322, 0.167, 0.022, 0.014);
      });
      r.box(i % 3 ? "warm" : "lemon", 0, 2.862, 0.321, 1.682, 0.083, 0.018);
      r.box("ivory", 0, 3.311, 0.042, pitch, r.height > 3.66 ? 0.513 : 0.382, 0.437);
    }),
  );
}
function diningCeiling(r: Layout, curved = false) {
  const y = r.height;
  r.box("chalk", 0, y + 0.049, 0, r.width + 0.11, 0.098, r.depth + 0.11);
  range(4, 4.434, (z) => {
    range(6, 4.106, (x, j) => {
      r.box("putty", x, y - 0.062, z, 0.893, 0.12, 0.904);
      r.box("vent", x, y - 0.122, z, 0.711, 0.037, 0.699);
      range(5, 0.101, (u) => r.box("steel", x + u, y - 0.143, z, 0.031, 0.009, 0.675));
      for (const s of [-1, 1]) {
        r.round("steel", x + 1.219 * s, y - 0.01, z + s * 0.896, 0.181, 0.031);
        r.round("lamp", x + 1.219 * s, y - 0.032, z + s * 0.896, 0.119, 0.018);
      }
      if (curved && j % 2 === 1) {
        for (const [w, finish, drop] of [
          [1.79, "warm", 0.034],
          [1.61, "ivory", 0.113],
        ] as const) {
          bands(r, finish, x - 2.05, y - drop, z, w, 0.142, 0.073, 0, H * 2, 32);
        }
      }
    });
  });
  for (const sign of [-1, 1]) {
    r.box("base", 0, y - 0.177, sign * 6.101, r.width, 0.355, 0.495);
    r.box("warm", 0, y - 0.175, sign * 5.84, r.width - 0.14, 0.06, 0.041);
    r.box("ivory", 0, y - 0.326, sign * 5.934, r.width, 0.068, 0.443);
  }
}
function stripeFloor(r: Layout, top: string, tone: string) {
  r.floor(top, 0, 0, r.width, r.depth);
  range(7, 2.92, (z) => r.box(tone, 0, 0.00061, z, r.width, 0.0012, 1.371));
}
function furong(id: string) {
  const r = new Layout(id, 26.764, 19.12, 3.628, 1.371);
  stripeFloor(
    r,
    id === "160" ? "porcelain" : id === "162" ? "slate" : "tile",
    id === "160" ? "tile" : id === "161" ? "marble" : "porcelain",
  );
  diningCeiling(r, id !== "160");
  edge(r, "back", (w) => windowWall(r, w, r.height, 0.317));
  edge(r, "front", (w) => wall(r, w));
  for (const side of ["left", "right"] as const)
    edge(r, side, (w) => {
      if (id === "162") windowWall(r, w, r.height, 0.272);
      else {
        wall(r, w);
        leafDoor(r, 4.98, 0.061, 0, "putty", 1.638, true);
      }
    });
  counter(r, 7);
  range(6, 4.304, (x) => range(5, 2.92, (z) => r.at(x, z + 2.92, 0, () => atTable(r, id))));
  for (const x of [-8.608, -4.304, 4.304, 8.608])
    for (const z of [-4.552, 4.366]) r.pillar("chalk", x, z, 0.539);
  if (id === "160") r.station("VT163", -2.104, -1.479, rad(-3));
  else if (id === "161") r.station("VT164", 0.071, -1.653, rad(1.56));
  else r.station("VT165", 0.011, -2.14, rad(1.68));
  return r;
}

function booth(r: Layout, x: number, z: number, colour: string) {
  r.at(x, z, 0, () => {
    r.solid(colour, 0, 0.731, 0, 2.18, 0.177, 0.219);
    r.box("black", 0, 0.216, 0, 2.112, 0.413, 1.288);
    for (const side of [-1, 1]) {
      r.solid(colour, 0, 0.437, side * 0.359, 2.166, 0.139, 0.611);
      r.box(colour, 0, 0.781, side * 0.112, 2.166, 0.554, 0.131, 0, -0.119 * side);
      r.solid("maple", 0, 0.758, side * 1.126, 2.163, 0.064, 0.754);
      for (const s of [-1, 1]) {
        r.round("iron", s * 0.687, 0.374, side * 1.126, 0.091, 0.735);
        r.round("chrome", s * 0.687, 0.031, side * 1.126, 0.341, 0.052);
      }
      range(3, 0.665, (u) =>
        chair(r, u, side * 1.722, side === 1 ? 0 : H, side === 1 ? "#ffca3e" : "ivory"),
      );
    }
  });
}
function lingyun() {
  const r = new Layout("163", 26.764, 19.12, 3.73, 1.428);
  r.floor("porcelainWhite", 0, 0, r.width, r.depth);
  for (let i = -9; i <= 9; i++)
    for (let j = -9; j <= 8; j++) {
      const mask = (i * 121 + j * 17 + 1855) % 19;
      if (mask < 5)
        r.box(
          ["#d9a051", "slate", "marble", "tile", "porcelain"][mask]!,
          i * 0.902,
          0.0012,
          j * 0.893,
          0.896,
          0.002,
          0.885,
        );
    }
  edge(r, "back", (w) => windowWall(r, w, r.height, 0.442));
  edge(r, "left", (w) => windowWall(r, w, r.height, 0.292));
  edge(r, "right", (w) => windowWall(r, w, r.height, 0.292));
  edge(r, "front", (w) => wall(r, w));
  counter(r, 7);
  diningCeiling(r);
  r.box("grille", 0, r.height - 0.176, 0, 4.042, 0.31, r.depth);
  range(6, 3.069, (z) => {
    for (const t of [-1, 1]) r.box("lamp", t * 1.766, r.height - 0.348, z, 0.123, 0.039, 2.636);
    r.box("slate", 0, r.height - 0.351, z, 1.012, 0.031, 1.046);
    range(7, 0.1, (v) => r.box("silver", 0, r.height - 0.376, z + v, 0.955, 0.024, 0.033));
  });
  for (const side of [-1, 1]) {
    for (const z of [-3.875, 1.815, 7.505]) {
      r.solid("chalk", side * 3.52, r.height / 2, z, 0.924, r.height, 0.919);
      r.box("graphite", side * 3.52, 0.093, z, 0.945, 0.186, 0.941);
      r.solid("chalk", side * 9.838, r.height / 2, z, 0.924, r.height, 0.919);
    }
    for (const z of [-1.036, 4.644]) {
      booth(r, side * 3.51, z, "#344253");
      booth(r, side * 9.892, z, "olive");
      table(r, side * 6.734, z, 1.49, "maple");
      range(6, H / 3, (a) =>
        chair(
          r,
          side * 6.734 + Math.sin(a) * 1.017,
          z + Math.cos(a) * 1.017,
          a,
          side > 0 ? "ivory" : "#ecac31",
        ),
      );
    }
  }
  r.station("VT167", -0.743, 0.889, rad(-9));
  return r;
}
function teaShop() {
  const r = new Layout("164", 26.764, 19.12, 3.697, 1.429);
  stripeFloor(r, "marble", "porcelain");
  edge(r, "right", (w) => windowWall(r, w, r.height, 0.101));
  edge(r, "back", (w) => windowWall(r, w, r.height, 0.222));
  edge(r, "left", (w) => wall(r, w));
  edge(r, "front", (w) => wall(r, w, "slate"));
  diningCeiling(r);
  for (const x of [-8.69, 0, 8.69]) {
    const w = 8.213;
    r.solid("ivory", x - 4.337, 1.853, -6.77, 0.454, 3.706, 0.739);
    glass(r, x, -6.819, w, 2.61, 0, false, "black");
    pull(r, x - 0.059, -6.813);
    pull(r, x + 0.066, -6.813);
    r.box("black", x, 3.115, -6.84, w, 1.043, 0.609);
    r.box("warm", x, 2.614, -6.705, w - 0.089, 0.027, 0.43);
    r.box("oak", x, 1.42, -9.395, w, 2.84, 0.126);
    for (const s of [-1, 1]) {
      r.box("leather", x + s * 2.413, 0.479, -7.986, 3.321, 0.951, 0.698);
      r.box("merbau", x + s * 2.413, 0.97, -7.982, 3.394, 0.069, 0.813);
      r.box("printSun", x + s * 2.167, 1.943, -9.31, 1.171, 1.274, 0.053);
      r.box("lamp", x + s * 2.647, 2.731, -7.617, 1.381, 0.064, 0.122);
    }
    // Generic illuminated lettering only, without reproducing a store mark.
    const word = x === 0 ? "TEA" : x < 0 ? "茶" : "KAFE";
    r.sign(word, x, 3.069, -6.512, x === 0 ? 2.142 : 1.729, 0.884, 0, "black");
  }
  for (const x of [-8.608, 4.304]) for (const z of [-3.505, 4.431]) r.pillar("chalk", x, z, 0.645);
  range(6, 4.304, (x) => range(4, 2.92, (z) => r.at(x, z + 3.014, 0, () => atTable(r, "164"))));
  r.station("VT168", 0.123, 0.372, rad(5));
  return r;
}
export function dining(id: string) {
  if (id === "163") return lingyun();
  if (id === "164") return teaShop();
  return furong(id);
}
