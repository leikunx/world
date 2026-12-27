import { entryStairs } from "./entry";
import { frame, north, west, Site, trim, ivory, plaza, level } from "./frame";
import { europeCentre } from "./europe-centre";
import { upperCourt } from "./upper-court";
import { disk, post, ridge } from "../campus";
import { weatheredRock } from "./rock";
import { canopy } from "../plants";
import { branch } from "../postcard-garden";

function shrubs(s: Site, x: number, z: number, ground: number, size: number, phase: number) {
  for (let i = 0; i < 3; i++) {
    const a = phase + (i * Math.PI) / 3;
    s.c.add(
      canopy,
      x + 0.18 * size * Math.cos(a),
      ground + 0.32 * size,
      z + 0.18 * size * Math.sin(a),
      size,
      0.71 * size,
      1,
      i === 1 ? "#7a9062" : "#526e49",
      a,
      0.14,
      0.2,
    );
  }
}

function entryPlanting(s: Site) {
  const soil = plaza - 0.11;
  // Seen from the lower forecourt, the broadleaf and conifer flank the
  // gateway. Both roots sit inside the existing stone planter walls.
  const x = 463.11,
    z = 396.37,
    trunk = 4.6;
  s.c.add(post, x, soil + trunk / 2, z, 0.283, trunk, 0.273, "#655145");
  const datum = s.c.base;
  s.c.base = (datum ?? 0) + soil;
  s.c.crown(x, z, 1.24, trunk);
  s.c.base = datum;
  const pineX = 448.43,
    pineZ = 386.94;
  s.block(pineX, pineZ, 0.48, 0.43, plaza, plaza + 7);
  const pineBark = "#54483d";
  branch(s.c, pineX, soil - 0.04, pineZ, -0.45, 8.7, -0.27, 0.187, pineBark);
  for (let tier = 0; tier < 5; tier++) {
    const h = 2.82 + 1.12 * tier;
    const u = pineX - (0.45 * h) / 8.7,
      v = pineZ - (0.27 * h) / 8.7;
    for (let i = 0; i < 4; i++) {
      const a = 0.32 + 1.44 * tier + i * 1.57;
      const reach = (2.55 - tier * 0.36) * (0.85 + 0.15 * Math.cos(a * 3.7));
      const dx = reach * Math.cos(a),
        dz = reach * Math.sin(a);
      const lift = 0.31 + 0.13 * Math.cos(a * 2.21);
      branch(s.c, u, soil + h - 0.07, v, dx, lift, dz, 0.081 - tier * 0.009, pineBark);
      for (let j = 0; j < 2; j++) {
        s.c.add(
          canopy,
          u + dx * 0.83,
          soil + h + lift - 0.05,
          v + dz * 0.83,
          1.18 + reach * 0.69,
          0.71 + reach * 0.16,
          1,
          j ? "#536a51" : "#405745",
          a + j * 1.55,
          0,
          0.32 + j * 0.66,
        );
      }
    }
  }
  s.c.add(canopy, pineX - 0.45, soil + 8.3, pineZ - 0.27, 1.33, 1.73, 1, "#566c50", 0.5, 0, 0.27);
  for (const [u, v, size] of [
    [446.5, 386.47, 1.19],
    [448.15, 387.1, 1.32],
    [449.53, 386.7, 0.95],
    [461.26, 395.47, 2.14],
    [463.42, 396.47, 1.64],
    [463.38, 397.92, 2.91],
    [466.19, 395.04, 1.83],
    [466.88, 400.05, 2.28],
  ] as const)
    shrubs(s, u, v, soil, size, u + v);
}

// The two crowns on the west side of the stone terrace screen the lower
// plinth and leave the bridge sign in the clear (admissions film, 10.4 s).
function courtGarden(s: Site) {
  s.at(north, "417 A楼");
  const high = level(1);
  // In the low view of the two inscriptions (414/07) foliage rises to
  // the soffit. Keep the taller crowns on the lower court behind it.
  for (const [x, z, y, size, crown] of [
    [-21.56, -18.52, high, 1.13, 0.68],
    [-25.76, -25.8, plaza, 1.59, 1.59],
    [-30.01, -20.05, plaza, 1.1, 1.1],
    [-17.2, -4.83, high, 0.82, 0.45],
  ] as const) {
    const r = size * 0.89;
    s.column(x, z, r, y, y + 0.31, "#ad9f8d");
    s.column(x, z, r - 0.089, y + 0.31, y + 0.345, "#705e4c", false);
    if (s.c.scene.userData.artSection) continue;
    const h = crown * 3.5;
    s.c.add(post, x, y + h * 0.5, z, 0.223 * crown, h, 0.221 * crown, "#5b4a3c");
    const datum = s.c.base;
    s.c.base = (datum ?? 0) + y;
    s.c.crown(x, z, crown, h);
    s.c.base = datum;
    for (let i = 0; i < 7; i++)
      shrubs(
        s,
        x + r * 0.71 * Math.cos(i * 0.898),
        z + r * 0.71 * Math.sin(i * 0.898),
        y + 0.32,
        0.69 * size,
        i * 0.59,
      );
  }
  // A turf strip follows the terrace edge behind the white rail.
  s.box(-15.07, -22.81, 6.84, 2.37, high - 0.02, high + 0.016, "#7f975b");
  s.box(-15.07, -21.58, 6.86, 0.105, high, high + 0.054, "#aca698");
  if (!s.c.scene.userData.artSection)
    for (let i = 0; i < 9; i++)
      shrubs(s, -18.3 + i * 0.704, -23.61, high, 0.72 + 0.1 * Math.cos(i * 2.1), i * 0.492);
}

// The small sign and notice case follow the tiled curve. They do not span
// the open entrance or obstruct its stair-side approach (417, photos 11/12).
function vestibule(s: Site) {
  const center = frame(north, 9.41, -5.81);
  function panel(angle: number) {
    s.at(frame(center, -3.34 * Math.sin(angle), 3.34 * Math.cos(angle), -angle));
  }
  panel(1.491);
  s.box(0, 0.187, 0.358, 0.059, plaza + 1.718, plaza + 2.113, "#483044");
  s.label("A", 0, 0.224, plaza + 1.93, 0.279, 0.336, 0, "transparent", "#fbf7ec");

  for (let i = 0; i < 5; i++) {
    panel(1.335 - i * 0.129);
    s.box(0, 0.195, 0.444, 0.073, plaza + 1.068, plaza + 2.23, "#8f7765");
    s.box(0, 0.239, 0.416, 0.024, plaza + 1.11, plaza + 2.184, "#efe3cd");
    s.box(0, 0.258, 0.416, 0.017, plaza + 2.04, plaza + 2.171, i === 0 ? "#b23832" : "#c8a354");
    s.box(0, 0.259, 0.36, 0.019, plaza + 1.783, plaza + 1.952, i % 2 ? "#945b48" : "#bc4741");
    for (let k = 0; k < 5; k++) {
      const y = plaza + 1.676 - k * 0.087;
      s.box(-0.016, 0.26, 0.29 - 0.017 * k, 0.021, y, y + 0.021, "#9e8579");
    }
  }
  s.at(north);
  const x = 8.98,
    z = -2.82,
    y = plaza + 3.148;
  s.column(x, z, 0.011, y + 0.175, plaza + 3.77, "#7b6039", false);
  s.c.add(ridge, x, y, z, 0.225, 0.183, 0.225, "#c23d2c");
  for (const v of [-0.178, 0.178])
    s.column(x, z, 0.067, y + v - 0.018, y + v + 0.018, "#d69f52", false);
  for (const v of [-0.04, 0, 0.04])
    s.column(x + v, z, 0.013, y - 0.351, y - 0.183, "#d39438", false);
}

function approach(s: Site) {
  s.at(west, "412 西院");
  // West is the lower parking forecourt. The high sea inscription belongs
  // on a separate facade. Leave the entire approach from the bend open.
  s.box(-20.65, 26.5, 40.7, 35, -0.22, 0.012, "#9c9e98");
  for (let j = 0; j < 12; j++) s.box(-20.65, 9.5 + j * 3.09, 40.64, 0.024, 0.013, 0.019, "#868981");
  for (let j = 0; j < 11; j++) s.box(-40 + j * 3.89, 26.5, 0.024, 34.9, 0.013, 0.019, "#868981");
  for (const z of [25.8, 30.37, 33.37, 40.51]) {
    const tone = z < 24 ? "#445454" : z < 31 ? "#e4dfd4" : "#616b75";
    s.wall(-10.04, z, 4.17, 1.852, 0.264, 0.926, tone);
    s.box(-9.81, z, 2.6, 1.65, 0.913, 1.43, "#324651");
    s.box(-9.78, z, 2.42, 1.69, 1.43, 1.52, tone);
    s.box(-12.139, z, 0.035, 0.65, 0.45, 0.64, "#426188");
    for (const side of [-1, 1]) {
      s.box(-12.138, z + side * 0.65, 0.08, 0.309, 0.6, 0.758, "#eee5c4");
      for (const x of [-11.4, -8.7])
        s.c.add(disk, x, 0.32, z + side * 0.855, 0.327, 0.189, 0.327, "#303334", 0, 0, Math.PI / 2);
    }
  }
  entryStairs(s);
  s.at(west, "414 广场");
  s.slab(-7.22, 21.7, -6.85, 6.85, plaza, 2, "#c6bdb0", 0.32);
  s.zone(
    -7.22,
    18.5,
    -6.85,
    6.85,
    plaza,
    "艺术广场 · 音乐厅请从展厅进入，沿东侧楼梯上楼",
    undefined,
    true,
  );
  s.wall(7.24, 0, 28.92, 13.69, -0.5, plaza - 0.27, "#afa390");
  if (!s.c.scene.userData.artSection) {
    s.at({ x: 0, z: 0, yaw: 0 });
    entryPlanting(s);
  }
  weatheredRock(s);
  courtGarden(s);
  // A rounded vestibule set between the doorway and outdoor gallery.
  s.at(north, "417 A楼");
  for (let j = 0; j < 12; j++) {
    const t = ((j + 0.5) * Math.PI) / 24;
    s.wall(
      9.41 - 3.34 * Math.sin(t),
      -5.81 + 3.34 * Math.cos(t),
      0.45,
      0.31,
      plaza,
      plaza + 3.79,
      ivory,
      -t,
    );
  }
  s.c.add(disk, 9.32, plaza + 3.808, -5.85, 3.51, 0.19, 3.51, trim);
  vestibule(s);
  for (const [x, z] of [
    [-4.4, -6.45],
    [3.5, -6.45],
    [16, -6.45],
  ])
    s.slab(x! - 1.71, x! + 1.71, z! - 0.53, -4.5, plaza, 2, "#c6bdb0", 0.21);
}

export function* openCourt(s: Site) {
  approach(s);
  yield;
  europeCentre(s);
  yield;
  upperCourt(s);
  yield;
}
