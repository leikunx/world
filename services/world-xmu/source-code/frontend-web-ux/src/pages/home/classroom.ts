import type { Campus } from "./campus";
import { economicsCourse, lecternAcross, lecternFromBack } from "./classroom-lectern";
import { haiyun202Seats } from "./haiyun-classroom-seating";
import { type Finishes, lettering } from "./interior-finish";
import { physicsDesk } from "./physics-desk";
import { physicsRoom } from "./physics-seat-plan";
import { partition } from "./stairwell";
import { walks } from "./walk-surfaces";

const trim = "#d2cec1",
  frame = "#4c5c59",
  walnut = "#8b5b40",
  ash = "#e3bb83",
  leaf = "#30544a";

const haiyunClassroomCues = {
  "201": {
    kind: "tide",
    hint: "潮汐示例",
    board: "#24464b",
    title: "201 · 潮汐观察",
    activity: "游戏示例 · 潮位与时间",
    direction: "中线为示例平均潮位",
    ink: "#d2efed",
  },
  "202": {
    kind: "walk",
    hint: "游戏挑战 · 靠窗或靠过道",
    board: "#423c32",
    title: "202 · 步行挑战",
    activity: "游戏挑战 · 靠窗座或靠过道座",
    direction: "起身后从另一扇门离开",
    ink: "#ffe0a5",
  },
} as const;

type HaiyunClassroomCue = (typeof haiyunClassroomCues)[keyof typeof haiyunClassroomCues];

export function haiyunClassroomCue(code: string): HaiyunClassroomCue | undefined {
  if (code === "201" || code === "202") return haiyunClassroomCues[code];
}

function desk(
  c: Campus,
  x: number,
  y: number,
  z: number,
  w: number,
  side: number,
  variant: number,
) {
  // Desk, shelf and a short row of folding seats. Allow passage between
  // banks of desks, with the same seat envelope on small screens.
  walks(c).wall(c, x, z + 0.23, w, 0.98, c.base! + y, c.base! + y + 0.94);
  c.box(x, y + 0.76, z, w, 0.06, 0.48, ash);
  c.box(x, y + 0.54, z - 0.18, w - 0.06, 0.39, 0.06, walnut);
  c.box(x, y + 0.44, z + 0.48, w - 0.17, 0.07, 0.41, "#bb874e");
  c.box(x, y + 0.72, z + 0.68, w - 0.15, 0.34, 0.07, "#af7843", 0, 0, -0.105);
  for (const s of [-1, 1]) {
    const u = x + s * (w / 2 - 0.19);
    c.box(u, y + 0.38, z, 0.075, 0.74, 0.31, frame);
    c.box(u, y + 0.23, z + 0.5, 0.076, 0.47, 0.27, frame);
    if (c.high) c.box(u, y + 0.59, z + 0.66, 0.061, 0.34, 0.057, frame);
  }
  if (c.high) {
    c.box(x, y + 0.574, z, w - 0.16, 0.038, 0.43, "#ba9160");
    for (let k = 1; k < 4; k++)
      c.box(x + w * (k / 4 - 0.5), y + 0.72, z + 0.67, 0.028, 0.33, 0.095, walnut);
    if (variant % 3 === 1) {
      c.box(x + side * 0.4, y + 0.8, z, 0.32, 0.035, 0.24, "#546b79", 0.17);
      c.box(x + side * 0.4, y + 0.821, z, 0.31, 0.009, 0.22, "#ede7ce", 0.17);
    }
  }
}

function board(
  c: Campus,
  x: number,
  y: number,
  z: number,
  course: string,
  side: number,
  code: string,
  cue?: HaiyunClassroomCue,
) {
  c.box(x, y + 1.84, z, 6.18, 1.85, 0.15, frame);
  c.box(x, y + 1.84, z + 0.082, 6.04, 1.72, 0.033, cue?.board ?? leaf);
  c.box(x, y + 0.914, z + 0.122, 6.26, 0.09, 0.27, trim);
  c.box(x + side * 2.1, y + 1.01, z + 0.16, 0.22, 0.11, 0.12, "#b99365");
  c.box(x, y + 2.81, z + 0.19, 6.28, 0.107, 0.43, frame);
  c.box(x, y + 2.758, z + 0.31, 6.02, 0.035, 0.14, "#fff4d3");
  // Example lessons only. The graph and equation must agree even in
  // the cheaper graphics tier. Stagger topics between adjacent rooms.
  const topic = (Number(code[0]) + Number(code[2])) % 4;
  const economics = course === economicsCourse,
    marine = course === "海洋科学",
    physics = course === physicsRoom.course;
  const formula = economics
    ? ["需求曲线", "供给曲线", "供给与需求", "市场均衡"][topic]!
    : marine
      ? ["潮汐与海平面", "海浪的周期", "理想深水波", "简谐波传播"][topic]!
      : physics
        ? ["简谐运动", physicsRoom.topic, "周期与频率", "振幅与相位"][topic]!
        : ["y = sin x", "y = cos x", "y = −sin x", "y = −cos x"][topic]!;
  const note = economics
    ? "纵轴 价格 P   ·   横轴 数量 Q"
    : marine
      ? ["平均潮位", "T = 1 / f", "波高 H = 2 A", "波速 c = λ f"][topic]!
      : physics
        ? ["x = A sin ωt", physicsRoom.formula, "ω = 2π f", "φ = 3π / 2"][topic]!
        : ["y′ = cos x", "y′ = −sin x", "y′ = −cos x", "y′ = sin x"][topic]!;
  const headingInk = cue?.ink ?? "#f2e6bc";
  lettering(
    c,
    cue?.title ?? course,
    x - 1.18,
    y + 2.36,
    z + 0.11,
    3,
    0.36,
    "transparent",
    headingInk,
  );
  lettering(
    c,
    cue?.activity ?? formula,
    x - 1.18,
    y + 1.86,
    z + 0.11,
    3.29,
    0.305,
    "transparent",
    "#dfebdc",
  );
  lettering(
    c,
    cue?.direction ?? note,
    x - 1.18,
    y + 1.407,
    z + 0.11,
    3.32,
    0.285,
    "transparent",
    "#dfebdc",
  );
  if (cue?.kind === "walk") {
    c.box(x + 1.63, y + 1.85, z + 0.108, 2.3, 0.56, 0.009, "#6a5238");
    lettering(
      c,
      "进门  →  选座  →  换门",
      x + 1.63,
      y + 1.85,
      z + 0.12,
      2.13,
      0.27,
      "transparent",
      headingInk,
    );
    return;
  }
  if (economics && code === "202")
    lettering(
      c,
      "讲台练习 · 试调价",
      x - 1.18,
      y + 1.12,
      z + 0.11,
      3.32,
      0.19,
      "transparent",
      "#f2e6bc",
    );
  const zero = economics ? 1.22 : 1.78;
  c.box(x + 1.59, y + zero, z + 0.116, 2.06, 0.016, 0.015, "#f0e5b6");
  c.box(x + 0.648, y + 1.85, z + 0.119, 0.018, 1.35, 0.011, "#f0e5b6");
  const steps = c.high ? 26 : 14;
  function draw(curve: (t: number) => number, chalk: string) {
    const w = 1.89 / steps;
    for (let i = 0; i < steps; i++) {
      const a = curve(i / steps),
        b = curve((i + 1) / steps);
      c.box(
        x + 0.654 + (i + 0.5) * w,
        y + zero + (a + b) * 0.5,
        z + 0.124,
        Math.hypot(w, b - a) + 0.004,
        0.021,
        0.013,
        chalk,
        0,
        Math.atan2(b - a, w),
      );
    }
  }
  if (economics) {
    if (topic !== 1) draw((t) => 1.154 - 0.98 * t, "#c6e1d6");
    if (topic !== 0) draw((t) => 0.165 + 0.98 * t, "#ffe1b8");
  } else draw((t) => 0.468 * Math.sin(((4 * t + topic) * Math.PI) / 2), "#c6e1d6");
  if (c.high)
    for (let i = 0; i < 4; i++)
      c.box(
        x - 1.75 + i * 0.187,
        y + 0.975,
        z + 0.196,
        0.118,
        0.022,
        0.023,
        i % 2 ? "#f0e7cb" : "#c6d9db",
        0.45 * Math.sin(i * 3.6),
      );
}

export function classroom(
  c: Campus,
  skin: Finishes,
  side: number,
  l: number,
  r: number,
  front: number,
  back: number,
  y: number,
  h: number,
  code: string,
  course: string,
  cue?: HaiyunClassroomCue,
) {
  const mid = (l + r) / 2,
    w = r - l,
    door = 1.19,
    upper = y + h - 0.2;
  skin.floor(c, l, r, back, front, y, "#d5b88d", 2);
  for (const s of [-1, 1]) {
    const a = s < 0 ? l : mid + door,
      b = s < 0 ? mid - door : r;
    partition(c, [a, b, front - 0.084, front + 0.084], y, y + 0.93, trim);
    skin.window(c, a, b, front, y + 0.93, upper - 0.5);
    c.box((a + b) / 2, y + 0.155, front + 0.1, b - a, 0.31, 0.09, "#8e8c7d");
    c.box((a + b) / 2, y + 0.919, front, b - a, 0.09, 0.31, walnut);
    c.box(mid + s * door, y + 1.31, front, 0.14, 2.62, 0.28, walnut);
    // Recessed leaf opens against the reveal, away from the aisle.
    const x = mid + s * (door + 0.07);
    partition(c, [x - 0.055, x + 0.055, front - 1.09, front], y, y + 2.51, walnut);
    c.box(x - s * 0.076, y + 1.7, front - 0.55, 0.044, 1.18, 0.76, "#718383");
    c.box(x - s * 0.12, y + 1.05, front - 0.86, 0.145, 0.059, 0.21, "#cda66e");
  }
  partition(c, [l, r, front - 0.101, front + 0.101], y + 2.54, y + h, trim);
  lettering(c, code + "  教室", mid, y + 2.822, front + 0.117, 1.64, 0.439, "#245e5c");
  if (cue?.kind === "walk")
    lettering(
      c,
      "连 廊 门",
      mid,
      y + 2.806,
      front - 0.115,
      1.38,
      0.384,
      "#7b542b",
      cue.ink,
      Math.PI,
    );
  else
    lettering(
      c,
      "出  口",
      mid,
      y + 2.806,
      front - 0.115,
      1.18,
      0.384,
      "#246651",
      "#ecffdc",
      Math.PI,
    );
  const span = Math.min(3.36, (w - 3.67) / 2);
  const firstDesk = front - 1.69;
  for (const s of [-1, 1]) {
    const x = mid + s * (1.39 + span / 2);
    for (let row = 0; row < 4; row++)
      desk(c, x, y, firstDesk - row * 1.215, span, s, row + side + s);
    for (const z of [front - 2.6, front - 5.64, front - 7.93]) {
      c.box(x, upper - 0.103, z, 3.41, 0.14, 0.32, trim);
      c.box(x, upper - 0.175, z, 3.32, 0.04, 0.276, "#fff5d1");
    }
  }
  if (cue?.kind === "walk") {
    for (const [u, label] of [
      [haiyun202Seats.window.u, "靠窗座"],
      [haiyun202Seats.aisle.u, "靠过道座"],
    ] as const) {
      c.box(u, y + 0.847, firstDesk + 0.12, 0.52, 0.114, 0.024, "#6b4b28");
      lettering(c, label, u, y + 0.847, firstDesk + 0.135, 0.48, 0.106, "transparent", cue.ink);
    }
  }
  if (code === physicsRoom.code && course === physicsRoom.course) physicsDesk(c, y);
  board(c, mid, y, back + 0.233, course, side, code, cue);
  const x = mid + side * lecternAcross,
    z = back + lecternFromBack;
  partition(c, [x - 0.72, x + 0.72, z - 0.364, z + 0.364], y, y + 0.945, walnut);
  c.box(x, y + 0.989, z, 1.65, 0.086, 0.84, ash);
  c.box(x, y + 1.13, z - 0.13, 0.059, 0.24, 0.07, frame);
  c.box(x, y + 1.31, z - 0.14, 0.55, 0.336, 0.054, frame, 0, 0, 0.26);
  c.box(x, y + 1.32, z - 0.111, 0.49, 0.28, 0.018, "#8ba9ae", 0, 0, 0.26);
  for (const s of [-1, 1]) {
    const a = s < 0 ? l : mid + 3.32,
      b = s < 0 ? mid - 3.32 : r;
    if (b - a < 0.2) continue;
    partition(c, [a, b, back - 0.1, back + 0.1], y, y + 0.946, trim);
    skin.window(c, a, b, back, y + 0.946, upper - 0.47);
    partition(c, [a, b, back - 0.1, back + 0.1], upper - 0.47, y + h, trim);
    c.box((a + b) / 2, y + 0.953, back, b - a, 0.087, 0.46, trim);
    c.box((a + b) / 2, upper - 0.4, back + 0.17, b - a, 0.117, 0.16, frame);
    for (const d of [-1, 1])
      c.box(
        (a + b) / 2 + d * (b - a) * 0.424,
        y + 1.995,
        back + 0.19,
        0.23,
        2.13,
        0.154,
        "#8caba9",
      );
  }
  partition(c, [mid - 3.32, mid + 3.32, back - 0.1, back + 0.1], y, y + h, "#d8d4c8");
}
