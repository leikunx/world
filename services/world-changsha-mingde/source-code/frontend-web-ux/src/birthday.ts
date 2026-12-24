import { birthday, diningFloor as floor, diningRooms } from "./dining-plan";
import { offset } from "./fixtures";
import { facade, type Builder, type Facade } from "./kit";
import { seeded } from "./site";
import { decal, paint } from "./materials";

// All the solids come from architecture.sculta. Construct this group only
// with the ground-floor dining fit-out, including the original wall print.
const metal = 0x25232a;
const tabletop = floor + 0.757;
const room = diningRooms[0];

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
    const r = i % 3 === 0 ? 0.076 : 0.154;
    const y = tabletop + (i % 3 === 0 ? 0.124 : 0.073);
    const tint = [0xfff5d4, 0xf4b562, 0xe4ed85, 0xffefbd][i % 4]!;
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
      0xffbd59,
      x + u * (r + 0.019),
      y + 0.075,
      z + v * (r + 0.019),
      0.046,
      0.038,
      0.046,
      a,
    );
  }
  b.add("curl", 0xfff9de, x, tabletop + 0.086, z, 0.165, 0.165, 0.165);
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
  b.add("column", 0xfdfaf2, x, tabletop - 0.238, z, 1.535, 0.238, 1.535);
  // Vertical folds follow the twelve facets of the exported Sculta cylinder.
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const nx = Math.sin(a),
      nz = Math.cos(a);
    b.add(
      "column",
      i % 2 ? 0xefeae3 : 0xfffdf5,
      x + 0.75 * nx,
      tabletop - 0.253,
      z + 0.75 * nz,
      0.067,
      0.245,
      0.067,
    );
  }
  for (let i = 0; i < 8; i++) chair(b, x, z, ((i + 0.5) * Math.PI) / 4);
  bouquet(b, x, z, near ? 0 : 0.4);
  if (near) noodles(facade(b, x, z, (-Math.PI * 3) / 8), b.low);
}

function birthdayPrint() {
  return decal(
    paint(640, 320, (p, w, h) => {
      p.fillStyle = "#f3d5a7";
      p.fillRect(0, 0, w, h);
      p.fillStyle = "#fff7e6";
      p.beginPath();
      p.roundRect(84, 28, 472, 269, 12);
      p.fill();
      p.strokeStyle = "#de7b45";
      p.lineWidth = 3;
      p.setLineDash([4, 7]);
      p.stroke();
      p.setLineDash([]);
      const colors = ["#fa9947", "#f56b60", "#4286cd", "#46bca2", "#fabd3f"];
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const x = w / 2 + side * (253 + (i % 2 ? 27 : -20));
          const y = 40 + 48 * i;
          p.strokeStyle = "#91694d";
          p.lineWidth = 1.6;
          p.beginPath();
          p.moveTo(x, y);
          p.lineTo(w / 2 + side * 248, 258);
          p.stroke();
          p.fillStyle = colors[i + (side > 0 ? 1 : 0)]!;
          p.beginPath();
          p.ellipse(x, y, 26, 33, side * 0.32, 0, 2 * Math.PI);
          p.fill();
          p.fillStyle = "#ffffff91";
          p.beginPath();
          p.ellipse(x - 9, y - 12, 6, 9, 0.47, 0, 2 * Math.PI);
          p.fill();
        }
        for (let i = 0; i < 3; i++) {
          const x = w / 2 + side * (196 + 38 * i);
          const y = i === 1 ? 227 : 250;
          p.fillStyle = colors[i + 1]!;
          p.fillRect(x - 19, y, 38, h - y - 20);
          p.fillStyle = "#fbea9d";
          p.fillRect(x - 3, y, 6, h - y - 20);
          p.fillRect(x - 19, y + 8, 38, 4);
        }
      }
      p.textAlign = "center";
      p.fillStyle = "#235693";
      p.font = "bold 88px Kaiti SC, STKaiti, KaiTi, serif";
      p.fillText("生日快乐", 320, 150, 350);
      p.font = "italic bold 38px Georgia, serif";
      p.fillText("Happy Birthday", 320, 202);
      p.fillStyle = "#9a462a";
      p.font = "bold 24px sans-serif";
      p.fillText("明德中学 · 学生生日角", 320, 261);
    }),
    false,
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

export function birthdayRoom(b: Builder) {
  const x = room.frame[0] + room.half - 0.5;
  const z = room.frame[1] - birthday.v;
  const f = facade(b, x, z, -Math.PI / 2);
  // Wood lining and the two green rails continue behind the standing cooler.
  f("block", 0xe7c098, 0, floor, -0.028, 4.96, 3.82, 0.098, "lacquer");
  f("block", 0xa46e42, 0, floor, 0.04, 4.96, 0.115, 0.048);
  for (let i = -3; i <= 3; i++) f("block", 0xae794f, i * 0.68, floor, 0.023, 0.011, 3.82, 0.008);
  f("block", 0x18876c, 0, 1.42, 0.058, 4.96, 0.142, 0.088);
  f("block", 0x49b595, 0, 1.56, 0.058, 4.96, 0.103, 0.095);
  if (typeof document !== "undefined")
    f("block", 0xffffff, 0.03, 1.66, 0.049, 3.16, 1.58, 0.042, birthdayPrint());
  if (typeof document !== "undefined") timberFloor(b);
  const front = facade(b, ...room.frame);
  // Glazing in the two north window bays. Preserve the open door at u=0.
  const span = (room.half - room.opening) / 3;
  for (const i of [1, 2]) {
    const u = -room.opening - (i + 0.5) * span;
    front("block", 0xdbe8eb, u - 0.19, 1.23, -0.21, span - 0.38, 1.57, 0.031, "clear");
    front("block", 0xe6ba87, u, floor, -0.435, span, 1.1 - floor, 0.062, "lacquer");
  }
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
