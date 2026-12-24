// Relative arrangement from the class league and graduation photographs.
// The end chosen for the stage, seating counts and floor finishes are illustrative.
import { courtSurface, mountedBoard, netMaterial } from "./basketball-court";
import { indoorPull, ringHeight } from "./basketball-plan";
import {
  gameCenter as center,
  speakerOffset,
  sideScreens,
  doorClearance,
  windowBeam,
  gym,
  playingFloor,
  rackCenters,
  rackLength,
  rackOffset,
  rackWidth,
  rowDepth,
  seatDepth,
  seatRows,
  seatWidth,
  stands,
  threshold as y,
} from "./gym-plan";
import { facade, pi, type Builder, type Facade } from "./kit";
import { decal, paint } from "./materials";
import { seeded } from "./site";

const steel = 0xe7e7db,
  padding = 0x222641,
  black = 0x222029;

function maple(p: CanvasRenderingContext2D) {
  const random = seeded(1952);
  p.fillStyle = "#a5764d";
  p.fillRect(-9, -16, 18, 32);
  for (let i = -52; i < 52; i++) {
    const x = i * 0.175;
    for (let z = -18 - random() * 2; z < 16; ) {
      const len = 1.2 + random() * 1.4;
      const shade = random() * 22;
      p.fillStyle = "rgb(" + (215 + shade) + "," + (158 + shade) + "," + (92 + shade) + ")";
      p.fillRect(x, z, 0.171, len - 0.012);
      p.fillStyle = "#fff6ba2d";
      p.fillRect(x + 0.055, z + 0.13, 0.011, len - 0.23);
      z += len;
    }
  }
  const glow = p.createLinearGradient(-9, 0, 9, 0);
  for (const [n, c] of [
    [0, "#a2603930"],
    [0.14, "#ffebbd60"],
    [0.33, "#ffffdb06"],
    [0.7, "#fff4ce18"],
    [0.86, "#ffefb858"],
    [1, "#a2603930"],
  ] as const)
    glow.addColorStop(n, c);
  p.fillStyle = glow;
  p.fillRect(-9, -16, 18, 32);
}

function baskets(b: Builder) {
  const { x, z } = center;
  const padText =
    typeof document === "undefined"
      ? "plain"
      : decal(
          paint(104, 320, (p, w, h) => {
            p.fillStyle = "#161b39";
            p.fillRect(0, 0, w, h);
            p.fillStyle = "#f6f1de";
            p.textAlign = "center";
            p.font = "bold 66px Kaiti SC, KaiTi, serif";
            p.fillText("明", 52, 133);
            p.fillText("德", 52, 219);
            for (const v of [30, 286]) p.fillRect(19, v, 66, 4);
          }),
        );
  for (const { x: cx, side } of rackCenters) {
    const yaw = (-side * pi) / 2;
    const f = facade(b, cx, z, yaw);
    const reach = rackOffset - 12.8;
    // The floor is continuous beneath the cantilever. Keep the wheels
    // and padded upright inside the same footprint as the physics box.
    f("panel", 0xffffff, 0, y + 0.018, 0, rackWidth * 1.7, 0.004, rackLength * 1.45, "shadow");
    for (const a of [-1, 1]) {
      for (const end of [-1, 1]) {
        f("coping", 0x30333a, a * 0.51, y, end * 1.04, 0.187, 0.21, 0.22);
      }
      const pt = (u: number, v: number, h: number) => [
        x + side * (rackOffset - v),
        y + h,
        z + side * u,
      ];
      b.beam("block", steel, pt(a * 0.34, -0.86, 0.38), pt(a * 0.34, 1.02, 3.31), 0.118);
      b.beam("block", steel, pt(a * 0.34, 0.88, 2.03), pt(a * 0.34, 2.44, 3.22), 0.102);
      b.beam("block", steel, pt(a * 0.26, 1.2, 3.34), pt(a * 0.76, reach - 0.055, 3.86), 0.048);
      f("block", steel, a * 0.34, y + 0.36, 0.87, 0.105, 2.99, 0.152);
    }
    f("coping", padding, 0, y + 0.12, 0, rackWidth, 0.46, rackLength);
    f("block", 0x4c5774, 0, y + 0.18, 0, rackWidth + 0.005, 0.048, rackLength + 0.005);
    f("coping", padding, 0, y + 0.49, 1, 0.99, 1.7, 0.49);
    f("block", 0xffffff, 0, y + 0.65, 1.245, 0.44, 1.36, 0.015, padText);
    f("block", steel, 0, y + 3.18, (reach + 0.47) / 2, 1.01, 0.168, reach - 0.48);
    f("coping", padding, 0, y + 3.11, reach - 0.65, 0.99, 0.145, 1.24);
    mountedBoard(
      b,
      [x + side * 12.8, z, yaw],
      y + ringHeight,
      padding,
      side < 0 ? netMaterial(y + ringHeight, indoorPull) : "mark",
    );
  }
}

function seating(b: Builder) {
  for (const bank of stands) {
    const f = facade(b, bank.x, bank.z, bank.side < 0 ? 0 : pi);
    f("panel", 0xffffff, 0, y + 0.006, 0, seatWidth + 1, 0.006, seatDepth * 1.55, "shadow");
    for (let row = 0; row < seatRows; row++) {
      const v = seatDepth / 2 - (row + 0.5) * rowDepth;
      const h = 0.123 + row * 0.318;
      f("block", 0x858689, 0, y, v, seatWidth, h, rowDepth);
      f("block", 0xb7b8b6, 0, y + h - 0.04, v + 0.3, seatWidth, 0.04, 0.036);
      f("block", 0x2e4f69, 0, y + h, v - 0.063, seatWidth - 0.13, 0.15, 0.34);
      for (let seat = 0; seat < 15; seat++) {
        const u = (seat - 7) * 0.59;
        const blue = [0x2873ab, 0x267ab8, 0x2a78b3][(row + seat) % 3]!;
        f("block", blue, u, y + h + 0.15, v - 0.035, 0.551, 0.104, 0.443);
        f("block", blue, u, y + h + 0.25, v - 0.225, 0.551, 0.37, 0.083);
        if (!b.low) f("block", 0x50a1d8, u, y + h + 0.582, v - 0.223, 0.537, 0.038, 0.096);
      }
    }
    for (const side of [-1, 1]) {
      const u = side * (seatWidth / 2 - 0.052);
      for (let row = 0; row < seatRows; row++) {
        const v = seatDepth / 2 - (row + 0.5) * rowDepth;
        f("block", 0xe4b444, u, y + 0.138 + row * 0.318, v, 0.074, 0.021, 0.61);
      }
    }
  }
}

function marquee() {
  return decal(
    paint(1024, 60, (p, w, h) => {
      p.fillStyle = "#241c1d";
      p.fillRect(0, 0, w, h);
      const words = "长沙市明德中学　·　怀求体育馆";
      p.fillStyle = "#ff7441";
      p.font = "bold 42px sans-serif";
      p.shadowColor = "#fa3c16";
      p.shadowBlur = 6;
      p.textBaseline = "middle";
      p.textAlign = "center";
      Array.from(words).forEach((letter, i) =>
        p.fillText(letter, w / 2 + (i - (words.length - 1) / 2) * 55, h / 2 + 3),
      );
      p.fillStyle = "#19131363";
      p.shadowBlur = 0;
      for (let a = 0; a < w; a += 3) p.fillRect(a, 0, 1, h);
      for (let a = 0; a < h; a += 3) p.fillRect(0, a, w, 1);
    }),
    false,
  );
}

// The strip sits above the valance. Its text is a caption for the model,
// rather than a reproduction of a particular graduation or match banner.
function stage(b: Builder) {
  const f = facade(b, playingFloor.left, center.z, pi / 2);
  f("block", 0x50232b, 0, y + 0.025, 0.25, 18.8, 8.74, 0.074);
  f("block", 0x582332, 0, y + 0.03, 0.327, 14.2, 6.96, 0.057);
  const drapes = [0x941c32, 0xb12535, 0x7f122a, 0x601224];
  for (let i = -31; i <= 31; i++) {
    const edge = Math.abs(i) > 21;
    const v = edge ? 0.501 : 0.39;
    const shade = drapes[(i + 32) % 4]!;
    f("block", shade, i * 0.294, y + 0.08, v, 0.302, 7.14, 0.105 + 0.035 * Math.cos(i * 1.92));
    if (!b.low) f("block", 0x5a1027, i * 0.294 + 0.124, y + 0.08, v + 0.045, 0.052, 7.14, 0.059);
    f("block", shade, i * 0.294, y + 7.08, 0.559, 0.302, 1.58, 0.098 + 0.032 * Math.cos(i * 1.92));
  }
  f("block", 0x681527, 0, y + 7.047, 0.545, 18.64, 0.108, 0.207);
  f("block", 0x322824, 0, y + 7.451, 0.657, 17.95, 1.15, 0.107);
  if (typeof document !== "undefined")
    f("block", 0xffffff, 0, y + 7.531, 0.72, 17.8, 0.988, 0.037, marquee());
  f("block", black, 0, y + 6.975, 0.632, 13.14, 0.082, 0.142);
  for (let i = -5; i <= 5; i++) {
    f("block", black, i * 1.17, y + 6.71, 0.597, 0.74, 0.27, 0.42);
    f("block", 0xfff2cf, i * 1.17, y + 6.732, 0.823, 0.611, 0.131, 0.042, "lantern");
    f("block", 0xffefc4, i * 1.17, y + 6.699, 0.654, 0.59, 0.019, 0.296, "lantern");
  }
  // Short curved line arrays, supported from the lighting batten.
  f("block", 0x414142, 0, y + 9.324, 1.01, 22.32, 0.172, 0.29);
  for (const side of [-1, 1]) {
    f("block", black, side * speakerOffset, y + 8.16, 1.01, 0.093, 1.19, 0.097);
    for (let i = 0; i < 7; i++) {
      const v = 1.01 + 0.008 * i * i;
      f("block", black, side * speakerOffset, y + 7.91 - i * 0.31, v, 0.99, 0.306, 0.594);
      f(
        "block",
        0x373439,
        side * speakerOffset,
        y + 7.945 - i * 0.31,
        v + 0.295,
        0.915,
        0.231,
        0.025,
      );
    }
  }
}

function curtainedWindow(f: Facade, low: boolean) {
  f("block", 0x4c4948, 0, y + 3.91, 0.346, 4.02, 2.86, 0.13);
  f("block", 0xf2e7cf, 0, y + 3.997, 0.411, 3.81, 2.66, 0.028, "lantern");
  f("block", 0x736563, 0, y + 3.948, 0.457, 0.079, 2.74, 0.115);
  for (const side of [-1, 1]) {
    f("block", 0x8c665d, side * 0.99, y + 4.028, 0.459, 1.687, 2.62, 0.066);
    for (let j = 0; j < (low ? 5 : 10); j++) {
      f(
        "block",
        j % 2 ? 0x936c62 : 0xa07b70,
        side * (0.239 + j * (low ? 0.34 : 0.169)),
        y + 4.021,
        0.509,
        low ? 0.22 : 0.094,
        2.637,
        0.063,
      );
    }
  }
  f("block", steel, 0, y + 3.897, 0.473, 4.145, 0.107, 0.18);
}

function matchDisplay() {
  let last = -1;
  const map = paint(512, 288, () => {});
  const p = (map.image as HTMLCanvasElement).getContext("2d")!;
  function update(makes: number, attempts: number) {
    const key = makes + attempts;
    if (last === key) return;
    last = key;
    p.fillStyle = "#131d2a";
    p.fillRect(0, 0, 512, 288);
    p.fillStyle = "#8b2326";
    p.fillRect(0, 0, 512, 60);
    p.fillStyle = "#fff6ec";
    p.font = "bold 30px sans-serif";
    p.textAlign = "center";
    p.fillText("明德中学　·　投篮练习", 256, 42);
    p.fillStyle = "#4a5b6c";
    p.fillRect(255, 85, 2, 127);
    for (const [x, label, value] of [
      [128, "命 中", makes],
      [384, "出 手", attempts],
    ] as const) {
      p.fillStyle = "#d4e8fc";
      p.font = "bold 27px sans-serif";
      p.fillText(label, x, 110);
      p.fillStyle = "#ffc554";
      p.font = "bold 92px monospace";
      p.fillText(String(value).padStart(2, "0"), x, 204, 214);
    }
    p.fillStyle = "#253446";
    p.fillRect(0, 237, 512, 51);
    p.fillStyle = "#d4e8fc";
    p.font = "500 24px sans-serif";
    p.fillText("传接球　·　跳投　·　篮板", 256, 272);
    map.needsUpdate = true;
  }
  update(0, 0);
  return { panel: decal(map, false), update };
}

function sideWall(b: Builder) {
  const stats = typeof document !== "undefined" ? matchDisplay() : undefined;
  const z = gym.back;
  for (let i = -7; i <= 7; i++) {
    const f = facade(b, center.x + i * 4.6, z, 0);
    curtainedWindow(f, b.low);
    const overPortal = Math.abs(center.x + i * 4.6 + 2.27 - gym.x) < playingFloor.clear + 0.125;
    const base = overPortal ? doorClearance : 0.03;
    f("block", 0xd7d1c6, 2.27, y + base, 0.391, 0.25, 7.403 - base, 0.095);
  }
  const beam = windowBeam;
  b.box(0x4c4648, beam.x, y + beam.bottom, beam.z, beam.w, beam.top - beam.bottom, beam.d);
  for (const u of sideScreens) {
    b.box(black, u, y + 2.72, z + 0.84, 7.61, 4.395, 0.322);
    b.box(0xffffff, u, y + 2.81, z + 1.013, 7.39, 4.218, 0.048, 0, stats?.panel);
  }
  // Vertical supports of the far wall continue right down to the skirting.
  // Extend only inward of the existing Sculta wall skins.
  for (let i = -7; i <= 7; i++) {
    const u = center.x + i * 4.6;
    b.box(0xbfb7a9, u + 2.27, y, playingFloor.end - 0.335, 0.218, 4.2, 0.16);
    b.box(0xd1c6b1, u, y + 0.11, playingFloor.end - 0.3, 4.32, 2.44, 0.075);
    if (!b.low)
      for (let k = -8; k <= 8; k++)
        b.box(0xc1b49e, u + k * 0.245, y + 0.13, playingFloor.end - 0.346, 0.02, 2.41, 0.021);
    b.box(0x9c866f, u, y + 2.48, playingFloor.end - 0.353, 4.32, 0.102, 0.087);
    b.box(0x736459, u, y, playingFloor.end - 0.353, 4.32, 0.14, 0.093);
  }
  return stats?.update;
}

export function gymEquipment(b: Builder) {
  if (typeof document !== "undefined") {
    // All the way from the vestibule to the curtains, the board lengths
    // and grain run along the centre line. Repeat a small seamless section
    // under the marked area so the perimeter needs no large map.
    const apron = decal(
      paint(512, 512, (p, w, h) => {
        const rnd = seeded(2480);
        for (let i = 0; i < w / 8; i++) {
          const off = Math.floor(rnd() * 128);
          for (let v = off - 128; v < h; v += 128) {
            const q = Math.floor(rnd() * 17);
            p.fillStyle = "rgb(" + (211 + q) + "," + (156 + q) + "," + (93 + q) + ")";
            p.fillRect(i * 8, v, 8, 128);
            p.fillStyle = "#572e121b";
            p.fillRect(i * 8, v, 1, 128);
            p.fillRect(i * 8, v, 8, 1);
            p.fillStyle = "#f9f2c71a";
            p.fillRect(i * 8 + 3, v + 12, 1, 96);
          }
        }
      }),
    );
    for (let i = -1; i <= 1; i++)
      for (let j = -3; j <= 3; j++)
        b.add(
          "panel",
          0xffffff,
          center.x + j * 10.36,
          y,
          35.65 + i * 10.06,
          10.06,
          0.004,
          10.36,
          pi / 2,
          apron,
        );
    const surface = courtSurface(b.low, maple);
    b.add("panel", 0xffffff, center.x, y + 0.001, center.z, 17.55, 0.008, 31.38, pi / 2, surface);
  }
  stage(b);
  const update = sideWall(b);
  baskets(b);
  seating(b);
  return update;
}
