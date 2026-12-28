// The class league and graduation photographs establish the relationship
// between the stage, baskets and seating. Dimensions are illustrative.
import { laterBend, revisedGround } from "./edition";
import { courtSurface, mountedBoard, netMaterial } from "./basketball-court";
import { indoorPull, ringHeight } from "./basketball-plan";
import {
  endStands,
  gameCenter as center,
  speakerOffset,
  courtDisplays,
  doorClearance,
  windowBeam,
  gym,
  playingFloor,
  rackCenters,
  rackLength,
  rackOffset,
  rackWidth,
  rowDepth,
  rowRise,
  seatWidth,
  stageDeck,
  stageFrame,
  stageTrim,
  stands,
  threshold as y,
} from "./gym-plan";
import { facade, pi, type Builder, type Facade } from "./kit";
import { decal, paint } from "./materials";
import { seeded } from "./site";

const steel = 0xe7e7db,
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
    laterBend || typeof document === "undefined"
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
    // Facing the stage, the league and campus footage put blue on the left and red on the right.
    const red = laterBend && side < 0;
    const padding = red ? 0xc11c33 : 0x222641;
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
      if (laterBend) {
        // Paired folding arms terminate just behind the glass. The knee
        // sits behind the top of the upright pad, clear of the run-out.
        const knee = pt(a * 0.329, 0.74, 2.24);
        b.beam("block", steel, pt(a * 0.329, -0.84, 0.5), knee, 0.134);
        b.beam("block", steel, pt(a * 0.329, 0.79, 0.48), knee, 0.162);
        b.beam("block", steel, knee, pt(a * 0.329, reach - 0.09, 3.39), 0.177);
        b.beam("block", steel, pt(a * 0.329, 0.75, 2.55), pt(a * 0.329, reach - 0.12, 3.65), 0.089);
        b.beam("block", steel, pt(a * 0.329, 1.94, 2.74), pt(a * 0.76, reach - 0.075, 3.81), 0.058);
        f("block", 0x767276, a * 0.346, y + 2.13, 0.746, 0.195, 0.255, 0.209);
        for (const inset of [-0.62, 0.53])
          f("block", red ? 0x8f1c2a : 0x171d35, a * 0.672, y + 0.14, inset, 0.015, 0.482, 0.029);
      } else {
        b.beam("block", steel, pt(a * 0.34, -0.86, 0.38), pt(a * 0.34, 1.02, 3.31), 0.118);
        b.beam("block", steel, pt(a * 0.34, 0.88, 2.03), pt(a * 0.34, 2.44, 3.22), 0.102);
        b.beam("block", steel, pt(a * 0.26, 1.2, 3.34), pt(a * 0.76, reach - 0.055, 3.86), 0.048);
        f("block", steel, a * 0.34, y + 0.36, 0.87, 0.105, 2.99, 0.152);
      }
    }
    if (laterBend) {
      f("coping", padding, 0, y + 0.119, 0, rackWidth, 0.519, rackLength);
      f(
        "block",
        red ? 0x961722 : 0x141731,
        0,
        y + 0.16,
        0,
        rackWidth + 0.008,
        0.085,
        rackLength + 0.009,
      );
      f("coping", padding, 0, y + 0.535, 0.86, 1.043, 1.641, 0.72);
      f("coping", red ? 0xbd1d2a : 0x2c3251, 0, y + 2.076, 0.86, 1.062, 0.125, 0.752);
      for (const edge of [-1, 1]) {
        f("block", red ? 0x9f192c : 0x1b203a, 0.455 * edge, y + 0.645, 1.223, 0.015, 1.426, 0.012);
        f("block", padding, 0.33 * edge, y + 3.069, reach - 0.17, 0.154, 0.621, 0.193);
      }
      f("block", red ? 0xc52b31 : 0x2e3558, 0, y + 2.998, reach - 0.81, 0.928, 0.157, 1.423);
    } else {
      f("coping", padding, 0, y + 0.12, 0, rackWidth, 0.46, rackLength);
      f("block", 0x4c5774, 0, y + 0.18, 0, rackWidth + 0.005, 0.048, rackLength + 0.005);
      f("coping", padding, 0, y + 0.49, 1, 0.99, 1.7, 0.49);
      f("block", 0xffffff, 0, y + 0.65, 1.245, 0.44, 1.36, 0.015, padText);
      f("block", steel, 0, y + 3.18, (reach + 0.47) / 2, 1.01, 0.168, reach - 0.48);
      f("coping", padding, 0, y + 3.11, reach - 0.65, 0.99, 0.145, 1.24);
    }
    mountedBoard(
      b,
      [x + side * 12.8, z, yaw],
      y + ringHeight,
      padding,
      side < 0 ? netMaterial(y + ringHeight, indoorPull) : "mark",
    );
  }
}

function longSideStandRail(f: Facade, firstStep: number, front: number, low: boolean) {
  // The photos show one level handrail in front of the red seats. Keep
  // each run within its current bank so the existing aisles remain open.
  const bottom = y + firstStep;
  const frame = 0x343337;
  const handrail = 0.83;
  f("block", 0xb5884a, 0, bottom + handrail, front, seatWidth, 0.045, 0.071);
  for (const height of low ? [0.26, 0.6] : [0.22, 0.43, 0.64])
    f("block", frame, 0, bottom + height, front, seatWidth, 0.031, 0.036);
  const posts = low ? 7 : 9;
  for (let i = 0; i < posts; i++) {
    const u = (i / (posts - 1) - 0.5) * (seatWidth - 0.11);
    f("block", frame, u, bottom - 0.012, front, 0.041, handrail + 0.021, 0.044);
  }
}

function seating(b: Builder) {
  for (const { x, z, yaw, rows, firstStep, red } of [...stands, ...endStands]) {
    const seatDepth = rows * rowDepth;
    const shades = red ? [0xb83841, 0xad2b3e, 0xb9343a] : [0x2873ab, 0x267ab8, 0x2a78b3];
    const longSideRail = revisedGround && red;
    const f = facade(b, x, z, yaw);
    f("panel", 0xffffff, 0, y + 0.006, 0, seatWidth + 1, 0.006, seatDepth * 1.55, "shadow");
    for (let row = 0; row < rows; row++) {
      const v = seatDepth / 2 - (row + 0.5) * rowDepth;
      const h = firstStep + row * rowRise;
      const fascia = longSideRail && row === 0;
      f("block", fascia ? 0x747477 : 0x858689, 0, y, v, seatWidth, h, rowDepth);
      f("block", fascia ? 0x858689 : 0xb7b8b6, 0, y + h - 0.04, v + 0.3, seatWidth, 0.04, 0.036);
      f("block", red ? 0x65282e : 0x2e4f69, 0, y + h, v - 0.063, seatWidth - 0.13, 0.15, 0.34);
      for (let seat = 0; seat < 15; seat++) {
        const u = (seat - 7) * 0.59;
        const color = shades[(row + seat) % 3]!;
        f("block", color, u, y + h + 0.15, v - 0.035, 0.551, 0.104, 0.443);
        f("block", color, u, y + h + 0.25, v - 0.225, 0.551, 0.37, 0.083);
        if (!b.low)
          f("block", red ? 0xd04b52 : 0x50a1d8, u, y + h + 0.582, v - 0.223, 0.537, 0.038, 0.096);
      }
    }
    if (laterBend) {
      const front = seatDepth / 2 - 0.065;
      if (longSideRail) longSideStandRail(f, firstStep, front, b.low);
      else {
        f("block", 0x343337, 0, y + firstStep + 0.52, front, seatWidth, 0.056, 0.049);
        f("block", 0x343337, 0, y + firstStep + 0.23, front, seatWidth, 0.039, 0.036);
        for (let j = -4; j <= 4; j++)
          f("block", 0x343337, j * 1.11, y + firstStep, front, 0.034, 0.55, 0.034);
      }
    }
    for (const side of [-1, 1]) {
      const u = side * (seatWidth / 2 - 0.052);
      for (let row = 0; row < rows; row++) {
        const v = seatDepth / 2 - (row + 0.5) * rowDepth;
        f("block", 0xe4b444, u, y + firstStep + 0.015 + row * rowRise, v, 0.074, 0.021, 0.61);
      }
    }
  }
}

// Use a model caption in place of the event-specific banners visible in photos.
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

function stageLighting(f: Facade) {
  const span = stageTrim.span - 0.12;
  const front = stageTrim.front - 0.09;
  const railBottom = y + stageTrim.top - 0.1;
  const rail = 0x414142;
  for (const bottom of [railBottom, railBottom + 0.066])
    f("block", rail, 0, bottom, front, span, 0.034, 0.156);
  for (let i = -6; i <= 6; i++)
    f("block", rail, (i * (span - 0.052)) / 12, railBottom, front, 0.052, 0.1, 0.148);

  // The 2025 graduation view (e05c4d109581) shows 13 heads on this rail.
  // Estimate their offsets from its apparent ends, x=253 and x=840.
  const centers = [359, 388, 416, 445, 476, 505, 547, 592, 617, 653, 684, 724, 746];
  for (const pixel of centers) {
    const u = ((pixel - 253) / (840 - 253) - 0.5) * span;
    f("block", rail, u, railBottom - 0.067, front, 0.074, 0.074, 0.084);
    f("coping", 0x2c2a2b, u, railBottom - 0.25, front, 0.32, 0.19, 0.166);
    f("block", 0x98968c, u, railBottom - 0.224, front + 0.079, 0.21, 0.11, 0.02);
  }
}

function stage(b: Builder) {
  const f = facade(b, ...stageFrame);
  const lift = laterBend ? stageDeck.height : 0;
  // Lower the valance and its model caption together within the existing frame.
  const valanceShift = revisedGround ? -0.24 : 0;
  if (laterBend) {
    const mid = (stageDeck.back + stageDeck.front) / 2;
    const depth = stageDeck.front - stageDeck.back;
    f("block", 0x81756b, 0, y, mid, stageDeck.width, lift - 0.036, depth);
    f("block", 0xa7654e, 0, y + lift - 0.036, mid, stageDeck.width, 0.036, depth);
    const pier = 1.05;
    for (const side of [-1, 1])
      f("block", 0xaaa7a1, side * ((stageTrim.span - pier) / 2), y, 0.48, pier, stageTrim.top, 0.4);
    const headerBottom = 8.64 + valanceShift;
    f(
      "block",
      0xaaa7a1,
      0,
      y + headerBottom,
      0.47,
      stageTrim.span - pier * 2,
      stageTrim.top - headerBottom,
      0.4,
    );
  }
  f("block", 0x50232b, 0, y + 0.025 + lift, 0.25, 18.8, 8.74 - lift, 0.074);
  f("block", 0x582332, 0, y + 0.03 + lift, 0.327, 14.2, 6.96 - lift, 0.057);
  const drapes = [0x941c32, 0xb12535, 0x7f122a, 0x601224];
  for (let i = -31; i <= 31; i++) {
    const edge = Math.abs(i) > 21;
    const v = edge ? 0.501 : 0.39;
    const shade = drapes[(i + 32) % 4]!;
    const bottom = y + 0.08 + lift;
    const height = 7.14 - lift;
    f("block", shade, i * 0.294, bottom, v, 0.302, height, 0.105 + 0.035 * Math.cos(i * 1.92));
    if (!b.low) f("block", 0x5a1027, i * 0.294 + 0.124, bottom, v + 0.045, 0.052, height, 0.059);
    f(
      "block",
      shade,
      i * 0.294,
      y + 7.08,
      0.559,
      0.302,
      1.58 + valanceShift,
      0.098 + 0.032 * Math.cos(i * 1.92),
    );
  }
  f("block", 0x681527, 0, y + 7.047, 0.545, 18.64, 0.108, 0.207);
  f("block", 0x322824, 0, y + 7.451 + valanceShift, 0.657, 17.95, 1.15, 0.107);
  if (typeof document !== "undefined")
    f("block", 0xffffff, 0, y + 7.531 + valanceShift, 0.72, 17.8, 0.988, 0.037, marquee());
  if (revisedGround) {
    stageLighting(f);
  } else {
    f("block", black, 0, y + 6.975, 0.632, 13.14, 0.082, 0.142);
    for (let i = -5; i <= 5; i++) {
      f("block", black, i * 1.17, y + 6.71, 0.597, 0.74, 0.27, 0.42);
      f("block", 0xfff2cf, i * 1.17, y + 6.732, 0.823, 0.611, 0.131, 0.042, "lantern");
      f("block", 0xffefc4, i * 1.17, y + 6.699, 0.654, 0.59, 0.019, 0.296, "lantern");
    }
  }
  // Short curved speaker arrays hang from the upper batten.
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
  for (const { frame, w, h, bottom } of courtDisplays) {
    const panel = facade(b, ...frame);
    panel("block", black, 0, y + bottom, 0.84, w, h, 0.322);
    panel("block", 0xffffff, 0, y + bottom + 0.09, 1.013, w - 0.22, h - 0.177, 0.048, stats?.panel);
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
