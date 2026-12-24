import { facade, type Builder, type Facade } from "./kit";
import { birthdayTable, birthdayRoom } from "./birthday";
import { decal, paint } from "./materials";
import { diningDisplays, displayWidth } from "./dining-displays";
import {
  counterFront,
  birthdaySeat,
  diningCeiling as top,
  diningFloor as floor,
  diningRooms,
  type DiningRoom,
} from "./dining-plan";

const steel = 0x828988,
  oak = 0x8a5535,
  jade = 0x32776e;

// One painted fascia per hall, including each window number. The stations
// have a physical serving ledge, opening and overhead rail behind the sign.
function serving(f: Facade, room: DiningRoom, low: boolean) {
  const { half, stations } = room;
  const student = room.title === "学生食堂";
  const front = counterFront(room);
  const width = 2 * half - 0.88 - (student ? 2 * displayWidth : 0);
  const step = width / stations,
    trim = student ? steel : jade,
    fascia = student ? 2.03 : 2.69;
  // Preserve the canvas budget while fitting a two-tier sign above the student windows.
  const cell = student ? 256 : 320;
  f("block", 0x898e83, 0, floor, front - 1.67, width, top - floor, 0.15, "stone");
  f(
    "block",
    student ? 0xfffaea : 0xbac0ba,
    0,
    floor,
    front - 0.86,
    width,
    0.88,
    1.5,
    student ? "stone" : "plain",
  );
  f("block", student ? 0xc3cdce : 0xf9f1dc, 0, floor + 0.87, front - 0.79, width, 0.11, 1.58);
  f("block", trim, 0, 0.37, front - 0.1, width, 0.11, 0.04);
  // End the soffit at the back wall's inner face. Overlapping their
  // coplanar upper faces causes the two finishes to flicker from above.
  f("block", 0xf1ddbb, 0, 2.64, front - 0.85, width, top - 2.64, 1.49);
  f("block", 0xffecc3, 0, 2.59, front - 0.44, width, 0.08, 0.24, "lantern");
  f("block", trim, 0, fascia, front - 0.1, width, 3.57 - fascia, 0.12);
  if (typeof document !== "undefined") {
    const banner = decal(
      paint(stations * cell, student ? 80 : 64, (ctx, w, h) => {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#215b51";
        if (student) {
          // Frosted glass, with the green queue disc and blue-edged white panel
          // seen at Mingde. The numbering and central placement are illustrative.
          const pane = ctx.createLinearGradient(0, 0, 0, h);
          pane.addColorStop(0, "#a5b3b7");
          pane.addColorStop(0.42, "#d3dcd9");
          pane.addColorStop(1, "#aeb9b9");
          ctx.fillStyle = pane;
        }
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < stations; i++) {
          const u = i * cell;
          const name = i === 0 ? "餐具领取" : i === stations - 1 ? "餐具回收" : "取 餐";
          if (student) {
            const center = u + cell / 2;
            ctx.fillStyle = "#737e81";
            ctx.fillRect(u, 0, 4, h);
            ctx.fillStyle = "#ffffff55";
            ctx.fillRect(u + 4, 0, 3, h);
            ctx.fillStyle = "#298836";
            ctx.beginPath();
            ctx.arc(center, 17, 15, 0, 2 * Math.PI);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 17px sans-serif";
            ctx.fillText(String(i + 1), center, 18);
            ctx.fillStyle = "#263e91";
            ctx.fillRect(center - 81, 35, 162, 41);
            ctx.fillStyle = "#fffefa";
            ctx.fillRect(center - 81, 39, 162, 33);
            ctx.fillStyle = "#212333";
            ctx.font = "bold 23px sans-serif";
            ctx.fillText(
              i === Math.floor(stations / 2)
                ? "低油低盐窗口"
                : i > 0 && i < stations - 1
                  ? "大众套餐"
                  : name,
              center,
              57,
            );
            continue;
          }
          ctx.fillStyle = "#ffdfa1";
          ctx.fillRect(u + 2, 10, 2, h - 20);
          ctx.font = "bold 37px sans-serif";
          ctx.fillText(String(i + 1).padStart(2, "0"), u + 78, h / 2 + 2);
          ctx.font = "bold 30px sans-serif";
          ctx.fillStyle = "#fff4da";
          ctx.fillText(name, u + 191, h / 2 + 1);
        }
      }),
      false,
    );
    f(
      "block",
      0xffffff,
      0,
      fascia + 0.03,
      front - 0.032,
      width - 0.04,
      3.51 - fascia,
      0.024,
      banner,
    );
  }
  for (let j = 0; j <= stations; j++) {
    const x = -width / 2 + step * j;
    f("block", student ? 0xb2bec2 : 0xe2d8ba, x, 1.19, front - 0.89, 0.18, 1.46, 1.51);
    if (j === stations) continue;
    const u = x + step / 2;
    // Plate stacks and the two return bins occupy opposite ends of the line.
    if (j === 0) {
      for (const side of [-1, 1]) {
        const cx = u + side * 0.68;
        f("block", steel, cx, 1.19, front - 0.71, 1.04, 0.31, 0.65);
        for (let k = 0; k < 4; k++)
          f("column", 0xfff5e3, cx, 1.5 + k * 0.046, front - 0.7, 0.43, 0.038, 0.43);
      }
      continue;
    }
    if (j === stations - 1) {
      for (const side of [-1, 1]) {
        const cx = u + side * 0.76;
        f("block", steel, cx, 1.19, front - 0.77, 1.31, 0.64, 0.71);
        f("block", 0x3b4345, cx, 1.32, front - 0.402, 1.08, 0.36, 0.047);
        f("block", 0xcbd6cf, cx, 1.295, front - 0.31, 1.18, 0.05, 0.32);
      }
      continue;
    }
    f("block", steel, u, 1.9, front - 1.21, step - 0.19, 0.086, 0.72);
    for (const s of [-1, 1]) {
      // Stainless food pans are inset into a raised surround.
      const cx = u + s * 0.56;
      f("block", 0x909995, cx, 1.19, front - 0.7, 0.91, 0.105, 0.58);
      f("block", 0xc6cdc9, cx, 1.29, front - 0.7, 0.96, 0.035, 0.63);
      if (s === 1) {
        f(
          "block",
          [0xd88a31, 0xad6737, 0x789744][j % 3]!,
          cx,
          1.325,
          front - 0.7,
          0.81,
          0.043,
          0.5,
        );
      }
      if (!low) {
        if (s === -1) f("block", 0x44484a, cx, 1.325, front - 0.7, 0.23, 0.046, 0.067);
        f("column", 0xfff3dd, cx, 1.986, front - 1.25, 0.34, 0.19, 0.34);
      }
    }
    f("block", 0x344743, x + 0.55, 1.19, front - 0.17, 0.36, 0.24, 0.23);
    f("block", 0x8eceb9, x + 0.55, 1.25, front - 0.048, 0.29, 0.127, 0.019);
  }
}

function benches(f: Facade, x: number, z: number, w: number, d: number, color: number) {
  f("block", 0xf5e8cd, x, floor + 0.69, z, w, 0.067, 0.82);
  f("block", steel, x, floor + 0.61, z, w - 0.12, 0.08, 0.68);
  for (const s of [-1, 1]) {
    const u = x + s * (w / 2 - 0.34);
    f("block", steel, u, floor, z, 0.093, 0.68, 0.16);
    f("block", steel, u, floor + 0.31, z, 0.12, 0.085, d - 0.21);
    f("block", steel, u, floor, z, 0.12, 0.053, d - 0.2);
    f("block", color, x, floor + 0.395, z + s * (d / 2 - 0.18), w, 0.068, 0.36);
  }
}

function teaTable(f: Facade, x: number, z: number, w: number, low: boolean) {
  f("column", 0xbb8053, x, floor + 0.69, z, 1.34, 0.067, 1.34);
  f("column", oak, x, floor, z, 0.17, 0.71, 0.17);
  f("column", oak, x, floor, z, 0.62, 0.07, 0.62);
  for (const [u, v] of [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
  ] as const) {
    const edge = w / 2,
      a = x + u * (edge - 0.24),
      c = z + v * (edge - 0.24);
    f("block", 0x8c9b77, a, floor + 0.39, c, 0.46, 0.09, 0.46);
    f(
      "block",
      oak,
      x + u * (edge - 0.028),
      floor + 0.465,
      z + v * (edge - 0.028),
      u ? 0.056 : 0.46,
      0.43,
      v ? 0.056 : 0.46,
    );
    for (const sign of [-1, 1]) {
      const at = a + sign * 0.172;
      if (low) f("block", oak, at, floor, c, 0.05, 0.4, 0.35);
      else
        for (const side of [-1, 1]) f("block", oak, at, floor, c + side * 0.172, 0.05, 0.4, 0.05);
    }
  }
}

// An original mural of the school clock, arcade and motto. The frame is
// solid in the model. Browser lettering is shared by all four side walls.
function schoolMural() {
  return decal(
    paint(896, 192, (p, w, h) => {
      p.fillStyle = "#f4e6c9";
      p.fillRect(0, 0, w, h);
      p.fillStyle = "#b96447";
      p.fillRect(38, 98, 358, 66);
      p.fillRect(169, 56, 94, 85);
      p.fillStyle = "#624a40";
      p.fillRect(31, 90, 372, 8);
      p.fillRect(162, 47, 108, 12);
      p.beginPath();
      p.moveTo(155, 47);
      p.lineTo(203, 20);
      p.lineTo(229, 20);
      p.lineTo(277, 47);
      p.fill();
      p.fillStyle = "#f4e6c9";
      for (let x = 59; x < 390; x += 35) {
        p.beginPath();
        p.arc(x, 131, 13, Math.PI, 2 * Math.PI);
        p.fill();
        p.fillRect(x - 13, 131, 26, 33);
      }
      p.beginPath();
      p.arc(216, 82, 22, 0, 2 * Math.PI);
      p.fill();
      p.strokeStyle = "#623b30";
      p.lineWidth = 3;
      p.beginPath();
      p.moveTo(216, 65);
      p.lineTo(216, 82);
      p.lineTo(230, 82);
      p.stroke();
      p.fillStyle = "#913d2d";
      p.textAlign = "center";
      p.font = "bold 74px STKaiti, KaiTi, serif";
      p.fillText("坚 苦 真 诚", 644, 108);
      p.fillStyle = "#5b5348";
      p.font = "25px STSong, serif";
      p.fillText("明德中学   ·   1903", 644, 153);
    }),
  );
}

function tray(f: Facade, x: number, z: number) {
  const y = floor + 0.757;
  f("block", 0xaab4af, x, y, z, 0.46, 0.024, 0.32);
  f("column", 0xf6e8ce, x - 0.082, y + 0.024, z, 0.19, 0.081, 0.19);
  f("column", 0x719049, x + 0.088, y + 0.024, z, 0.128, 0.038, 0.128);
  for (const dz of [0.112, 0.131]) f("block", oak, x, y + 0.024, z + dz, 0.29, 0.011, 0.011);
}

// Local to each entrance. Reuse the base Sculta kit and instancing batches
// so visiting the rooms needs no new mesh download or dynamic light.
export function diningInterior(b: Builder) {
  const mural = typeof document === "undefined" ? undefined : schoolMural();
  for (const room of diningRooms) {
    const [cx, cz, yaw] = room.frame;
    const f = facade(b, cx, cz, yaw);
    const student = room.title === "学生食堂";
    const { half, depth, tableWidth: w, tableDepth: d } = room;
    serving(f, room, b.low);
    if (student) {
      diningDisplays(b, room);
      birthdayRoom(b);
    }
    for (const side of [-1, 1]) {
      const stripe = student ? jade : oak;
      const center = side * (half - 0.46),
        angle = (-side * Math.PI) / 2;
      const muralZ = student && side === -1 ? -9.55 : -depth * 0.45;
      f("block", oak, center, 1.58, muralZ, 7.38, 1.67, 0.104, "plain", angle);
      if (mural)
        f("block", 0xffffff, center - side * 0.061, 1.64, muralZ, 7.24, 1.55, 0.028, mural, angle);
      f("block", stripe, side * 1.42, floor + 0.002, -depth / 2, 0.087, 0.006, depth - 3.2);
      f("block", stripe, side * (half - 0.44), floor, -depth / 2, 0.055, 1.03, depth - 0.82);
      for (const v of room.beams)
        f("block", stripe, side * room.pier, floor + 0.21, v, 0.47, 0.96, 0.47);
      for (const [i, u] of room.columns.entries())
        for (const [j, v] of room.rows.entries()) {
          const x = side * u;
          if (birthdaySeat(room, x, v)) birthdayTable(b, x);
          else {
            f("panel", 0xffffff, x, floor + 0.001, v, w * 1.41, 0.007, d * 1.41, "shadow");
            if (student) benches(f, x, v, w, d, (i + j) % 3 === 1 ? 0xd78946 : jade);
            else teaTable(f, x, v, w, b.low);
            if ((i + j + (side === 1 ? 1 : 0)) % (b.low ? 5 : 3) === 0) tray(f, x, v);
          }
          if (student) {
            f("block", 0xb6b3aa, x, top - 0.16, v, 1.65, 0.16, 0.43);
            f("block", 0xfff9db, x, top - 0.17, v, 1.56, 0.023, 0.36, "lantern");
          } else {
            f("column", oak, x, 3.15, v, 0.035, top - 3.15, 0.035);
            f("branch", 0xa76a41, x, 2.86, v, 0.63, 0.34, 0.63);
            f("column", 0xffe2ae, x, 2.83, v, 0.51, 0.041, 0.51, "lantern");
          }
        }
    }
  }
}
