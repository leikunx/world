import {
  birthday,
  diningCeiling as ceiling,
  diningFloor as floor,
  diningRooms,
} from "./dining-plan";
import { offset } from "./fixtures";
import { facade, type Builder, type Facade } from "./kit";
import { seeded } from "./site";
import { decal, paint } from "./materials";

// All the solids come from architecture.sculta. Build them with the
// ground-floor dining fit-out and paint the birthday display in place.
const metal = 0x25232a;
const tabletop = floor + 0.757;
const room = diningRooms[0];
const wallHeight = 3.82;
const timberWidth = 4.52;
const timberCenter = -0.22;
const posterBayWidth = 0.82;
// The poster bay ends here along the student hall's local depth axis.
export const birthdayWallEnd = birthday.v - (timberCenter + timberWidth / 2 + posterBayWidth);

function chair(b: Builder, x: number, z: number, angle: number) {
  const f = facade(b, x, z, angle);
  const radius = 0.895;
  const back = radius + 0.163;
  f("column", metal, 0, floor + 0.38, radius, 0.39, 0.045, 0.39);
  f("column", 0xee7235, 0, floor + 0.424, radius, 0.385, 0.046, 0.385);
  // A semicircular tube and three braces make the fan visible from either side.
  f("archband", metal, 0, floor + 0.723, back, 0.414, 0.222, 0.023);
  for (const side of [-1, 1]) {
    f("block", metal, side * 0.197, floor + 0.408, back, 0.022, 0.324, 0.023);
    f("block", metal, side * 0.143, floor, radius + 0.115, 0.03, 0.4, 0.03);
    f("block", metal, side * 0.143, floor, radius - 0.115, 0.03, 0.4, 0.03);
    const a = offset([x, z, angle], 0, back);
    const c = offset([x, z, angle], side * 0.19, back);
    b.beam("block", metal, [a[0], floor + 0.51, a[1]], [c[0], floor + 0.736, c[1]], 0.016);
    f("block", metal, side * 0.17, floor + 0.392, radius + 0.104, 0.076, 0.032, 0.137);
  }
  f("block", metal, 0, floor + 0.392, back, 0.404, 0.032, 0.026);
  f("block", metal, 0, floor + 0.404, back, 0.018, 0.536, 0.019);
}

function bouquet(b: Builder, x: number, z: number, spin: number) {
  b.add("column", 0xc6ba89, x, tabletop, z, 0.29, 0.083, 0.29);
  const count = b.low ? 7 : 11;
  for (let i = 0; i < count; i++) {
    const a = spin + (i * 2 * Math.PI) / count;
    const u = Math.sin(a),
      v = Math.cos(a);
    b.add(
      "curl",
      i % 2 ? 0x4f843f : 0x2e633d,
      x + u * 0.174,
      tabletop + 0.035,
      z + v * 0.174,
      0.125,
      0.059,
      0.28,
      a,
      "plain",
      0.24,
    );
    const r = i % 3 === 0 ? 0.076 : 0.158;
    const y = tabletop + (i % 3 === 0 ? 0.162 : 0.083);
    const tint = [0xfff8e6, 0xffd4a2, 0xebf0a0, 0xfff0d7][i % 4]!;
    b.add("curl", tint, x + u * r, y, z + v * r, 0.113, 0.107, 0.113, a);
    // Petals overlap the calyx, tilted away from each flower axis.
    if (!b.low)
      for (let j = 0; j < 5; j++) {
        const theta = spin + i + j * Math.PI * 0.4;
        b.add(
          "curl",
          j % 2 ? tint : 0xfff1d5,
          x + u * r + 0.04 * Math.sin(theta),
          y + 0.043,
          z + v * r + 0.04 * Math.cos(theta),
          0.068,
          0.055,
          0.071,
          theta,
          "plain",
          0.44,
        );
      }
    b.add(
      "curl",
      0xfbd183,
      x + u * (r + 0.019),
      y + 0.075,
      z + v * (r + 0.019),
      0.046,
      0.038,
      0.046,
      a,
    );
  }
  b.add("curl", 0xfff9ee, x, tabletop + 0.109, z, 0.165, 0.165, 0.165);
}

function noodles(f: Facade, low: boolean) {
  // Reports describe a bowl of birthday noodles. Leave the flowers in
  // the centre and serve the bowl at the place nearest the side aisle.
  const y = tabletop,
    x = 0,
    z = 0.496;
  f("block", 0x873d28, x, y, z, 0.456, 0.019, 0.318);
  const dish = y + 0.019;
  f("column", 0xf6efda, x, dish, z, 0.132, 0.028, 0.132);
  f("column", 0x307166, x, dish + 0.028, z, 0.192, 0.043, 0.192);
  f("column", 0xfff7e1, x, dish + 0.071, z, 0.254, 0.057, 0.254);
  f("column", 0xc07034, x, dish + 0.128, z, 0.228, 0.005, 0.228);
  const broth = dish + 0.133;
  for (let i = -2; i <= 2; i++) {
    const w = 0.13 - Math.abs(i) * 0.013;
    f(
      "block",
      i % 2 ? 0xffdc99 : 0xffe7b1,
      x + 0.016,
      broth,
      z + 0.016 * i,
      w,
      0.009,
      0.012,
      "plain",
      0.068 * i,
    );
  }
  f("column", 0xffffeb, x - 0.048, broth + 0.005, z + 0.014, 0.089, 0.019, 0.075);
  f("column", 0xffaf28, x - 0.048, broth + 0.024, z + 0.014, 0.042, 0.012, 0.039);
  for (const side of [-1, 1]) {
    f("block", 0x492d1e, x + 0.165 + side * 0.011, dish, z, 0.009, 0.009, 0.257);
    f("branch", 0x57802f, x + side * 0.03, broth, z - 0.064, 0.056, 0.015, 0.037);
  }
  if (!low)
    for (let i = 0; i < 5; i++)
      f(
        "column",
        i % 2 ? 0x6c982e : 0xb43c23,
        x + 0.023 + i * 0.008,
        broth + 0.009,
        z + 0.034 - i * 0.015,
        0.014,
        0.011,
        0.017,
      );
}

export function birthdayTable(b: Builder, u: number) {
  const [x, z] = offset(room.frame, u, birthday.v);
  const near = u === -room.columns[2];
  b.add("panel", 0xffffff, x, floor + 0.001, z, 3.27, 0.006, 3.27, 0, "shadow");
  b.add("column", metal, x, floor, z, 0.81, 0.061, 0.81);
  b.add("column", metal, x, floor + 0.06, z, 0.19, 0.661, 0.19);
  b.add("column", 0xfcfaf7, x, tabletop - 0.34, z, 1.482, 0.322, 1.482);
  b.add("column", 0xffffff, x, tabletop - 0.021, z, 1.535, 0.021, 1.535);
  // Vertical folds follow the twelve facets of the exported Sculta cylinder.
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const nx = Math.sin(a),
      nz = Math.cos(a);
    const drop = 0.343 + 0.021 * Math.sin(i * 1.75);
    b.add(
      "column",
      i % 2 ? 0xf4f0ed : 0xfffdfa,
      x + 0.722 * nx,
      tabletop - drop,
      z + 0.722 * nz,
      0.081,
      drop - 0.014,
      0.081,
    );
  }
  for (let i = 0; i < 8; i++) chair(b, x, z, ((i + 0.5) * Math.PI) / 4);
  bouquet(b, x, z, near ? 0 : 0.4);
  if (near) noodles(facade(b, x, z, (-Math.PI * 3) / 8), b.low);
}

// The school photos show an asymmetrical display and a poster in the
// white bay immediately to its right. Use original party artwork on one map.
function birthdayWall() {
  return decal(
    paint(512, 400, (p, w, h) => {
      const edge = Math.round((w * timberWidth) / (timberWidth + posterBayWidth));
      const wood = p.createLinearGradient(0, 0, edge, 0);
      wood.addColorStop(0, "#f5d8ae");
      wood.addColorStop(0.42, "#ebc99d");
      wood.addColorStop(1, "#e1b98c");
      p.fillStyle = wood;
      p.fillRect(0, 0, edge, h);
      p.fillStyle = "#efede5";
      p.fillRect(edge, 0, w - edge, h);
      const grain = seeded(17908);
      for (let x = 2; x < edge; x += 2 + 3 * grain()) {
        p.fillStyle = grain() < 0.45 ? "#fdf0d438" : "#92673917";
        p.fillRect(x, 0, 0.85, h);
      }
      p.fillStyle = "#926b473b";
      for (let x = 44; x < edge; x += 51) p.fillRect(x, 0, 0.9, h);
      p.fillRect(0, 71, edge, 1.1);

      const oval = (color: string, x: number, y: number, rx: number, ry: number) => {
        p.fillStyle = color;
        p.beginPath();
        p.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
        p.fill();
      };
      const blue = "#174f95";
      const star = (x: number, y: number, size: number) => {
        p.fillStyle = blue;
        p.beginPath();
        p.moveTo(x, y - size);
        for (let i = 1; i <= 10; i++) {
          const angle = (i * Math.PI) / 5;
          const radius = i % 2 === 0 ? size : size * 0.42;
          p.lineTo(x + Math.sin(angle) * radius, y - Math.cos(angle) * radius);
        }
        p.fill();
      };
      const arch = (color: string, x: number, y: number, r: number, width: number) => {
        p.strokeStyle = color;
        p.lineWidth = width;
        p.beginPath();
        p.moveTo(x - r, 252);
        p.lineTo(x - r, y);
        p.arc(x, y, r, Math.PI, 2 * Math.PI);
        p.lineTo(x + r, 252);
        p.stroke();
      };
      arch("#e44937", 73, 143, 27, 15);
      arch("#f58d42", 348, 132, 48, 18);
      arch("#f6a64d", 289, 249, 34, 13);
      p.fillStyle = "#fffaf1";
      p.fillRect(137, 100, 169, 152);
      p.strokeStyle = "#cfbfb2";
      p.lineWidth = 1;
      p.strokeRect(140, 103, 163, 145);

      const colors = ["#47c9b8", "#f7b444", "#8266c9", "#33a9e6", "#ee877a"];
      const balloons = [
        [120, 99, 19, 25],
        [138, 76, 12, 17],
        [148, 107, 15, 17],
        [151, 137, 14, 20],
        [126, 141, 10, 17],
        [355, 117, 9, 12],
        [347, 104, 10, 13],
        [364, 119, 9, 12],
        [338, 122, 8, 12],
        [350, 133, 11, 13],
      ] as const;
      for (const [i, [x, y, rx, ry]] of balloons.entries()) {
        p.strokeStyle = "#8f664d";
        p.lineWidth = 0.8;
        p.beginPath();
        p.moveTo(x, y + ry - 2);
        p.lineTo(i < 5 ? 132 : 351, i < 5 ? 185 : 154);
        p.stroke();
        oval(colors[i % colors.length]!, x, y, rx, ry);
        oval("#fff7df47", x - rx * 0.28, y - ry * 0.32, rx * 0.31, ry * 0.43);
      }
      for (let i = 0; i < 6; i++) {
        const x = 252 + 9 * i;
        const y = 105 + i * 3.5;
        p.fillStyle = colors[i % colors.length]!;
        p.beginPath();
        p.moveTo(x, y);
        p.lineTo(x + 8, y + 3);
        p.lineTo(x + 4, y + 11);
        p.fill();
      }
      for (const [x, y, size] of [
        [166, 118, 5],
        [171, 162, 4],
        [276, 125, 4],
        [295, 151, 5],
        [286, 182, 3.5],
      ] as const)
        star(x, y, size);
      p.save();
      p.translate(226, 155);
      p.rotate(-0.1);
      p.textAlign = "center";
      p.fillStyle = blue;
      p.font = "bold 43px Kaiti SC, STKaiti, KaiTi, serif";
      p.fillText("生日快乐", 0, 0, 152);
      p.font = "italic bold 29px Snell Roundhand, Brush Script MT, cursive";
      p.fillText("Happy Birthday", 0, 30, 154);
      p.strokeStyle = blue;
      p.lineWidth = 1.65;
      p.beginPath();
      p.moveTo(14, 34);
      p.lineTo(40, 31);
      p.lineTo(27, 38);
      p.lineTo(61, 35);
      p.stroke();
      p.restore();
      p.fillStyle = "#b66b49";
      for (const [i, width] of [58, 34, 48].entries())
        p.fillRect(222 - width / 2, 203 + i * 6, width, 1.3);

      // A guest with swept hair holds a tiered cake with both hands.
      const shirt = "#d03d43";
      const skin = "#ffebbd";
      const ink = "#302a35";
      p.fillStyle = ink;
      p.beginPath();
      p.arc(101, 165, 25, Math.PI, 2 * Math.PI);
      p.lineTo(125, 180);
      p.lineTo(114, 192);
      p.lineTo(83, 185);
      p.lineTo(76, 174);
      p.fill();
      oval(skin, 101, 172, 20, 18);
      p.fillStyle = ink;
      p.beginPath();
      p.moveTo(81, 170);
      p.lineTo(84, 151);
      p.lineTo(116, 149);
      p.lineTo(122, 168);
      p.lineTo(110, 162);
      p.lineTo(102, 155);
      p.lineTo(92, 165);
      p.fill();
      oval(ink, 95, 169, 2.4, 2.4);
      oval(ink, 109, 169, 2.4, 2.4);
      oval("#eca67e", 90, 176, 3.5, 2);
      oval("#eca67e", 114, 176, 3.5, 2);
      p.strokeStyle = ink;
      p.lineWidth = 1.8;
      p.beginPath();
      p.arc(102, 175, 5, 0.15 * Math.PI, 0.85 * Math.PI);
      p.stroke();

      p.fillStyle = skin;
      p.fillRect(96, 188, 13, 13);
      p.fillStyle = shirt;
      p.fillRect(78, 212, 51, 40);
      oval(shirt, 103, 212, 26, 15);
      oval("#ffcfab", 103, 201, 8, 3);
      p.strokeStyle = shirt;
      p.lineWidth = 10;
      p.beginPath();
      p.moveTo(82, 210);
      p.lineTo(83, 226);
      p.lineTo(97, 231);
      p.moveTo(125, 210);
      p.lineTo(145, 222);
      p.lineTo(138, 231);
      p.stroke();

      const cakeX = 116;
      oval("#513a43", cakeX, 229, 28, 5);
      for (const [y, radius, cake, icing] of [
        [216, 21, "#974a38", "#f7ddb0"],
        [204, 16, "#be713e", "#f4bc68"],
        [192, 11, "#ab5551", "#fff3db"],
      ] as const) {
        p.fillStyle = cake;
        p.fillRect(cakeX - radius, y, radius * 2, 8);
        oval(cake, cakeX, y + 8, radius, 4);
        oval(icing, cakeX, y, radius, 4);
        for (const u of [-0.6, 0, 0.6]) oval(icing, cakeX + radius * u, y + 3, 2.5, 2.4);
      }
      p.fillStyle = "#a95475";
      p.fillRect(cakeX - 2, 184, 4, 8);
      oval("#f6ab52", cakeX, 180, 2.5, 4);
      oval(skin, 97, 230, 6, 4.5);
      oval(skin, 138, 230, 6, 4.5);

      const gifts = [
        [268, 231, 17, 21, "#ec6e49"],
        [285, 237, 19, 15, "#ed669a"],
        [302, 222, 14, 30, "#f3a332"],
        [319, 230, 15, 22, "#7557bd"],
        [331, 241, 39, 11, "#49bbdc"],
        [370, 231, 22, 21, "#e74c42"],
        [374, 207, 16, 24, "#dc453d"],
        [394, 236, 16, 16, "#ed669a"],
      ] as const;
      for (const [x, y, width, height, color] of gifts) {
        p.fillStyle = color;
        p.fillRect(x, y, width, height);
        p.fillStyle = "#fff2b8";
        p.fillRect(x + width * 0.57, y, 2, height);
        p.fillRect(x, y + 4, width, 2);
        if (height > 16) {
          oval("#fff2b8", x + 4, y + 10, 1.25, 1.25);
          oval("#fff2b8", x + width - 4, y + height - 5, 1.25, 1.25);
        }
      }
      for (const y of [160, 179]) {
        p.fillStyle = "#fff7e7";
        p.fillRect(345, y, 59, 13);
        p.fillStyle = "#bf825d";
        for (let x = 352; x < 397; x += 5) p.fillRect(x, y + 5, 3, 2);
      }

      const poster = edge + 14;
      p.fillStyle = "#3b995d";
      p.fillRect(poster, 100, 49, 145);
      p.fillStyle = "#f1f1cf";
      p.fillRect(poster + 3, 108, 43, 129);
      for (let i = 0; i < 6; i++) {
        oval(i % 2 ? "#a4b563" : "#71874f", poster + 11 + i * 5, 160 - (i % 3) * 7, 8, 19);
        oval("#e1d38a", poster + 11 + i * 5, 168 - (i % 3) * 7, 3, 6);
      }
      p.fillStyle = "#644836";
      p.textAlign = "center";
      p.font = "bold 25px sans-serif";
      p.fillText("油", poster + 24, 217);
    }),
  );
}

// The local floor inset follows the window bay. Bake the window-side
// gradient, seams and contact shading once when the hall is first visited.
// A separate local light would recompile every surface program on arrival.
function timberFloor(b: Builder) {
  const pixel = b.low ? 48 : 80;
  const left = 48.12,
    north = 88.45;
  const mat = decal(
    paint(Math.round(8.4 * pixel), Math.round(5.25 * pixel), (g, w, h) => {
      const r = seeded(17908);
      g.fillStyle = "#bc8756";
      g.fillRect(0, 0, w, h);
      const step = h / 26;
      for (let i = 0; i < 26; i++) {
        const y = i * step;
        for (let x = (-r() * w) / 4; x < w; x += w / 4) {
          g.fillStyle = "hsl(" + (30 + r() * 3) + " 56% " + (67 + r() * 8) + "%)";
          g.fillRect(x, y, w / 4 - 0.75, step - 0.75);
          for (let j = 0; j < 25; j++) {
            g.fillStyle = j % 3 ? "#6942290c" : "#ffffed16";
            g.fillRect(x + (r() * w) / 16, y + r() * step, w * (0.06 + r() * 0.12), 0.7);
          }
        }
      }
      const daylight = g.createLinearGradient(0, 0, 0, h);
      daylight.addColorStop(0, "#fff1c3a6");
      daylight.addColorStop(0.42, "#ffeab34d");
      daylight.addColorStop(1, "#73432d14");
      g.fillStyle = daylight;
      g.fillRect(0, 0, w, h);
      function contact(x: number, z: number, radius: number) {
        const u = (x - left) * pixel,
          v = (z - north) * pixel,
          rad = radius * pixel;
        const shade = g.createRadialGradient(u, v, 0, u, v, rad);
        shade.addColorStop(0, "#4129129c");
        shade.addColorStop(0.56, "#5c321748");
        shade.addColorStop(1, "#5c321700");
        g.fillStyle = shade;
        g.fillRect(u - rad, v - rad, rad * 2, rad * 2);
      }
      for (const u of room.columns.slice(2)) {
        const [x, z] = offset(room.frame, -u, birthday.v);
        contact(x, z, 1.41);
        for (let j = 0; j < 8; j++) {
          const a = ((j + 0.5) * Math.PI) / 4;
          contact(x + 0.9 * Math.sin(a), z + 0.9 * Math.cos(a), 0.395);
        }
      }
      for (const u of birthday.pots) contact(...offset(room.frame, u, birthday.potRow), 0.55);
      contact(56.3, 89, 0.68);
    }),
  );
  b.add("panel", 0xffffff, left + 4.2, floor + 0.0005, north + 2.625, 8.4, 0.004, 5.25, 0, mat);
}

function birthdayCeiling(b: Builder) {
  const [x, z] = offset(room.frame, -room.columns[3] - 0.45, birthday.v + 0.22);
  const fanY = ceiling - 0.59;
  b.add("column", 0xe6e2d7, x, ceiling - 0.052, z, 0.16, 0.052, 0.16);
  b.add("column", 0xb2aea4, x, fanY + 0.098, z, 0.027, ceiling - fanY - 0.098, 0.027);
  b.add("column", 0xf6f4ec, x, fanY, z, 0.247, 0.098, 0.247);
  for (let i = 0; i < 3; i++) {
    const angle = 0.21 + i * ((2 * Math.PI) / 3);
    b.add(
      "block",
      0xf6f4ec,
      x + 0.405 * Math.sin(angle),
      fanY + 0.057,
      z + 0.405 * Math.cos(angle),
      0.152,
      0.028,
      0.665,
      angle,
      "plain",
      0,
      -0.1,
    );
  }
  // Two suspended strips flank the fan within the window bay. Keep them
  // clear of the dining room's existing rectangular ceiling fixtures.
  const bracketY = ceiling - 0.428;
  for (const dz of [-1.2, 1.77]) {
    for (const dx of [-0.565, 0.565]) {
      b.add("column", 0xd7d4c9, x + dx, bracketY, z + dz, 0.018, ceiling - bracketY, 0.018);
      b.add("block", 0xe4e1d7, x + dx, bracketY - 0.038, z + dz, 0.096, 0.068, 0.183);
    }
    b.add("block", 0xe4e1d7, x, bracketY, z + dz, 1.24, 0.035, 0.181);
    for (const side of [-1, 1]) {
      const tubeZ = z + dz + side * 0.043;
      b.beam(
        "column",
        0xfffcf2,
        [x - 0.56, bracketY - 0.017, tubeZ],
        [x + 0.56, bracketY - 0.017, tubeZ],
        0.048,
      );
    }
  }
}

export function birthdayRoom(b: Builder) {
  const x = room.frame[0] + room.half - 0.5;
  const z = room.frame[1] - birthday.v;
  const f = facade(b, x, z, -Math.PI / 2);
  const posterBayCenter = timberCenter + (timberWidth + posterBayWidth) / 2;
  f("block", 0xe7c098, timberCenter, floor, -0.028, timberWidth, wallHeight, 0.098, "lacquer");
  f("block", 0xefede5, posterBayCenter, floor, -0.028, posterBayWidth, wallHeight, 0.098);
  f("block", 0xa46e42, timberCenter, floor, 0.04, timberWidth, 0.115, 0.048);
  f("block", 0x278764, timberCenter, 1.42, 0.058, timberWidth, 0.142, 0.088);
  f("block", 0x59c09c, timberCenter, 1.56, 0.058, timberWidth, 0.103, 0.095);
  if (typeof document !== "undefined")
    f(
      "block",
      0xffffff,
      timberCenter + posterBayWidth / 2,
      floor,
      0.028,
      timberWidth + posterBayWidth,
      wallHeight,
      0.01,
      birthdayWall(),
    );
  if (typeof document !== "undefined") timberFloor(b);
  const front = facade(b, ...room.frame);
  birthdayCeiling(b);
  // Glazing in the two north window bays. Preserve the open door at u=0.
  const span = (room.half - room.opening) / 3;
  const headBottom = 3.4;
  const lining = 0.014;
  for (const i of [1, 2]) {
    const u = -room.opening - (i + 0.5) * span;
    front("block", 0xdbe8eb, u - 0.19, 1.23, -0.21, span - 0.38, 1.57, 0.031, "clear");
    front("block", 0xe6ba87, u, floor, -0.435, span, 1.1 - floor, 0.062, "lacquer");
    front("block", 0xf3e9d8, u, headBottom, -0.43, span, ceiling - headBottom, 0.058);
    // Cover both exposed brick undersides, ending at the transom and ceiling.
    front("block", 0xeee4cc, u, headBottom - lining, -0.365, span, lining, 0.19);
    front("block", 0xfff9e7, u, ceiling - lining, -0.54, span, lining, 0.42);
  }
  front(
    "block",
    0xe6ba87,
    -room.half + 0.44,
    floor,
    -0.435,
    0.23,
    ceiling - floor,
    0.062,
    "lacquer",
  );
  const [a, v, depth, width, height] = birthday.cooler;
  const [cx, cz] = offset(room.frame, a, v);
  const ac = facade(b, cx, cz, -Math.PI / 2);
  ac("block", 0xf2eee2, 0, floor, 0, width, height - floor, depth);
  ac("block", metal, 0, height - 0.393, 0.25, 0.563, 0.325, 0.018);
  for (let i = 0; i < 5; i++)
    ac("block", 0xdddacd, 0, height - 0.365 + 0.063 * i, 0.265, 0.55, 0.03, 0.039);
  ac("block", 0x34574f, 0.12, height - 0.532, 0.253, 0.286, 0.094, 0.011);
  for (const [i, u] of birthday.pots.entries()) {
    const [px, pz] = offset(room.frame, u, birthday.potRow);
    const h = 0.373 + 0.032 * (i % 4);
    front("panel", 0xffffff, u, floor + 0.001, birthday.potRow, 0.84, 0.006, 0.84, "shadow");
    front("column", i % 3 ? 0xc9cec9 : 0xaab9b9, u, floor, birthday.potRow, 0.437, h, 0.437);
    front("column", 0xe3e2da, u, floor + h - 0.056, birthday.potRow, 0.461, 0.056, 0.461);
    front("column", 0x594026, u, floor + h, birthday.potRow, 0.396, 0.014, 0.396);
    const n = b.low ? 6 : 10;
    for (let j = 0; j < n; j++) {
      const rot = i * 1.73 + j * 2.4;
      const length = (0.4 + 0.13 * (j % 4)) * (i % 3 === 0 ? 1.12 : 0.84);
      const tilt = 0.12 + (3 - (j % 4)) * 0.269;
      const r = length * 0.48 * Math.sin(tilt);
      b.add(
        "curl",
        [0x427346, 0x6a9c37, 0x236143, 0x387952][(i + j) % 4]!,
        px + Math.sin(rot) * r,
        floor + h - 0.5 * length * (1 - Math.cos(tilt)),
        pz + Math.cos(rot) * r,
        0.175,
        length,
        0.078,
        rot,
        "plain",
        tilt,
      );
    }
  }
}
