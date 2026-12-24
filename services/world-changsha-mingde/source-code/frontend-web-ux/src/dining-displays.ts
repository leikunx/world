import { counterFront, diningCeiling, diningFloor as floor, type DiningRoom } from "./dining-plan";
import { offset, type Frame } from "./fixtures";
import { facade, type Builder, type Facade } from "./kit";
import { decal, paint } from "./materials";

// The health corner and screen are documented. Their positions in these
// two recesses are illustrative. Nothing projects into the old aisle.
export const displayWidth = 2.24;
const ink = 0x303437;
const porcelain = 0xe9e6dc;

function nutrition(f: Facade) {
  // Black pamphlet stand. Three trays and a framed placard.
  const rack = -0.56;
  for (const side of [-1, 1]) {
    const post = rack + side * 0.266;
    f("block", ink, post, floor, -0.32, 0.032, 1.47, 0.052);
    f("block", ink, post, floor, -0.28, 0.044, 0.046, 0.32);
  }
  f("block", ink, rack, floor + 1.078, -0.32, 0.53, 0.393, 0.034);
  f("block", porcelain, rack, floor + 1.099, -0.3, 0.485, 0.345, 0.015);
  for (let j = 0; j < 3; j++) {
    const y = floor + 0.08 + j * 0.32;
    f("block", ink, rack, y, -0.28, 0.54, 0.03, 0.17);
    for (let i = 0; i < 4; i++) {
      const x = rack + (i - 1.5) * 0.123;
      const paper = [0xf6d38e, 0x9bd1bc, 0xf4b1a0, 0x8badc5][(i + j) % 4]!;
      f("block", paper, x, y + 0.03, -0.284, 0.116, 0.232 - 0.018 * ((i + j) % 3), 0.052);
      f("block", porcelain, x, y + 0.137, -0.255, 0.098, 0.055, 0.012);
    }
    f("block", ink, rack, y + 0.023, -0.205, 0.54, 0.041, 0.018);
  }
  if (typeof document === "undefined") return;
  f(
    "block",
    0xffffff,
    rack,
    floor + 1.101,
    -0.29,
    0.476,
    0.34,
    0.011,
    decal(
      paint(224, 160, (p, w, h) => {
        p.fillStyle = "#f4f6df";
        p.fillRect(0, 0, w, h);
        p.strokeStyle = "#387b62";
        p.lineWidth = 4;
        p.strokeRect(6, 6, w - 12, h - 12);
        p.fillStyle = "#1e7056";
        p.font = "bold 30px sans-serif";
        p.textAlign = "center";
        p.fillText("合理搭配", w / 2, 65);
        p.fillText("按需取餐", w / 2, 113);
      }),
    ),
  );
  const board = decal(
    paint(448, 512, (p, w, h) => {
      p.fillStyle = "#edece9";
      p.fillRect(0, 0, w, h);
      p.fillStyle = "#c6c5c1";
      for (const x of [80, 401]) p.fillRect(x, 0, 2, h);
      p.fillRect(0, 346, w, 2);
      p.textAlign = "center";
      p.font = "bold 39px sans-serif";
      p.fillStyle = "#ac5027";
      p.fillText("营养健康角", w / 2, 80);
      p.fillStyle = "#4d675e";
      p.fillRect(262, 127, 3, 30);
      p.translate(264, 220);
      const green = p.createLinearGradient(0, -74, 0, 74);
      green.addColorStop(0, "#d9e682");
      green.addColorStop(1, "#258c66");
      p.fillStyle = green;
      p.beginPath();
      p.arc(0, 0, 74, 0, Math.PI * 2);
      p.fill();
      for (let k = 0; k < 4; k++) {
        p.strokeStyle = ["#4b98b1", "#44a753", "#ffcf4c", "#d6594c"][k]!;
        p.lineWidth = 13;
        p.beginPath();
        p.arc(0, 0, 54, Math.PI * (1.22 + 0.14 * k), Math.PI * (1.355 + 0.14 * k));
        p.stroke();
      }
      p.fillStyle = "#123c2f";
      p.font = "bold 18px sans-serif";
      p.fillText("减盐减油", 0, 0);
      p.fillText("均衡膳食", 0, 24);
    }),
  );
  f("block", 0xffffff, 0, floor + 0.024, -0.565, 2.15, 2.46, 0.014, board);
}

function scale(b: Builder, frame: Frame) {
  const f = facade(b, ...frame);
  const x = 0.37;
  f("block", 0xb5babb, x, floor, -0.268, 0.348, 0.082, 0.52);
  f("block", ink, x, floor + 0.082, -0.268, 0.343, 0.019, 0.515);
  f("column", ink, x, floor + 0.095, -0.461, 0.044, 1.006, 0.044);
  f("column", porcelain, x, floor + 0.839, -0.461, 0.051, 0.16, 0.051);
  // The scale face tips towards a standing reader. Place both layers on
  // the same normal so the chrome edge stays visible from the side.
  const tilt = Math.PI / 4;
  const normal = Math.sin(tilt);
  // Small radial marks and a needle on the physical dial.
  const face = (u: number, v: number, w: number, length: number, tint: number) => {
    const [px, pz] = offset(frame, x + u, -0.427 + (0.037 + v) * normal);
    b.add(
      "block",
      tint,
      px,
      floor + 1.097 + (0.037 - v) * normal - 0.002,
      pz,
      w,
      0.004,
      length,
      frame[2],
      "plain",
      tilt,
    );
  };
  face(0, -0.027, 0.008, 0.081, 0xbc362d);
  if (!b.low)
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.48;
      // Parallel ticks keep the small dial legible in the tilted plane.
      face(0.079 * Math.sin(a), -0.079 * Math.cos(a), 0.006, 0.012, ink);
    }
  for (const [h, diameter, rise, tint] of [
    [0.056, 0.234, 0, 0x8c928f],
    [0.008, 0.199, 0.031, porcelain],
  ] as const) {
    const [px, pz] = offset(frame, x, -0.427 + Math.sin(tilt) * rise);
    b.add(
      "column",
      tint,
      px,
      floor + 1.097 + Math.cos(tilt) * rise - h / 2,
      pz,
      diameter,
      h,
      diameter,
      frame[2],
      "plain",
      tilt,
    );
  }
}

function television(f: Facade) {
  f("block", ink, 0, floor + 1.2, -0.47, 1.84, 1.1, 0.25);
  if (typeof document === "undefined") return;
  const map = decal(
    paint(512, 288, (p, w, h) => {
      p.fillStyle = "#143843";
      p.fillRect(0, 0, w, h);
      p.fillStyle = "#fce0a3";
      p.font = "bold 36px sans-serif";
      p.fillText("明德中学　·　膳食堂", 27, 51);
      p.font = "bold 31px sans-serif";
      ["大众套餐", "粉面、包点、盖码饭", "称重自助"].forEach((text, i) => {
        const y = 91 + 62 * i;
        p.fillStyle = "#446966";
        p.fillRect(26, y - 17, w - 52, 2);
        p.fillStyle = "#f7d38b";
        p.fillText(i + 1 + "楼", 32, y + 24);
        p.fillStyle = "#f7f5e6";
        p.fillText(text, 131, y + 24);
      });
    }),
    false,
  );
  f("block", 0xffffff, 0, floor + 1.25, -0.337, 1.748, 1.0, 0.022, map);
}

export function diningDisplays(b: Builder, room: DiningRoom) {
  for (const side of [-1, 1]) {
    const center = side * (room.half - 0.44 - displayWidth / 2);
    const frame: Frame = [...offset(room.frame, center, counterFront(room)), room.frame[2]];
    const f = facade(b, ...frame);
    f("block", porcelain, 0, floor, -1.09, displayWidth, diningCeiling - floor, 1.03);
    f("block", 0x516965, 0, floor, -0.537, displayWidth, 0.093, 0.09);
    f(
      "block",
      porcelain,
      0,
      floor + 2.56,
      -0.305,
      displayWidth,
      diningCeiling - floor - 2.56,
      0.55,
    );
    f("block", 0xffedca, 0, floor + 2.531, -0.305, 1.29, 0.03, 0.23, "lantern");
    f("block", porcelain, -side * (displayWidth / 2 - 0.038), floor, -0.29, 0.08, 2.56, 0.57);
    if (side < 0) {
      nutrition(f);
      scale(b, frame);
    } else television(f);
  }
}
