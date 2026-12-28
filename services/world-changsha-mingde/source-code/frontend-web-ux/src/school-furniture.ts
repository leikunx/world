import type { Builder, Material } from "./kit";
import { desk, deskPlan, pupilSeats, type PupilSeat, type Room } from "./desk-plan";
import { seeded } from "./site";
import { MeshBasicMaterial } from "three";
import { decal, paint } from "./materials";
import { chalk, hand, paintLesson, rose, slate, yellow } from "./class-lessons";

type Plan = ReturnType<typeof deskPlan>;
type Rng = () => number;
const turn = Math.PI / 2;
const walnut = 0x835231,
  honey = 0xb67b45,
  maple = 0xe0ae6c,
  steel = 0xa2aaa7;
const deskTops = [0xe6b46c, 0xe9bd79, 0xdba76a, 0xdca663];
const deskFrames = [honey, 0xb57842, 0xbf8249, 0xa96b37];
const e206Tops = [0xce9657, 0xc79151, 0xc59052, 0xcf985a];
const e206Frames = [0xae793f, 0xa9753c, 0xb47d43, 0xa26d3a];
const bindings = [0x68839b, 0x96493f, 0x55958b, 0xe1b459, 0xeee6cd, 0x435973];

// The wooden desks and two-rail chair backs follow the visible joinery in
// the school's 2025 photos. The contents are original classroom props.
function books(
  b: Builder,
  x: number,
  y: number,
  z: number,
  random: Rng,
  count: number,
  occupied = false,
) {
  for (let k = 0; k < count; k++) {
    const tint = bindings[Math.floor(random() * bindings.length)]!;
    const angle = random() * 0.16 - 0.08;
    const a = x + random() * 0.018 - 0.009,
      c = z + random() * 0.017 - 0.008;
    const h = 0.012 + 0.009 * random();
    if (occupied) continue;
    b.box(0xfff8de, a, y, c, 0.232, h, 0.171, angle);
    b.box(tint, a, y + h, c, 0.238, 0.003, 0.177, angle);
    if (!b.low)
      b.box(
        tint,
        a - 0.116 * Math.cos(angle),
        y,
        c + 0.116 * Math.sin(angle),
        0.004,
        h,
        0.175,
        angle,
      );
    y += h + 0.003;
  }
}

// The 2023 classroom reference shows a second type with pale steel
// sled bases, moulded orange seats and a gap down the backrest.
function moldedChair(b: Builder, x: number, y: number, z: number) {
  const frame = 0xe3e2d8,
    shell = 0xc77742;
  b.add("pillar", 0xd58949, x, y + desk.seat - 0.033, z, 0.345, 0.033, 0.398);
  for (const side of [-1, 1]) {
    const v = z + side * 0.155;
    b.box(frame, x, y, v, 0.333, 0.037, 0.037);
    b.box(frame, x, y + 0.033, v, 0.052, 0.376, 0.036);
    b.box(frame, x + 0.146, y + 0.395, v, 0.036, 0.252, 0.036);
    b.box(frame, x + 0.073, y + 0.388, v, 0.163, 0.029, 0.034);
    b.add(
      "pillar",
      shell,
      x + 0.153,
      y + 0.697 - 0.019,
      z + side * 0.107,
      0.276,
      0.038,
      0.197,
      0,
      "plain",
      0,
      turn,
    );
    if (!b.low) {
      for (const h of [0.63, 0.687, 0.744])
        b.box(0xb76939, x + 0.172, y + h, z + side * 0.107, 0.004, 0.008, 0.176);
    }
  }
  b.box(shell, x + 0.153, y + 0.56, z, 0.037, 0.077, 0.074);
}

function table(
  b: Builder,
  x: number,
  y: number,
  z: number,
  random: Rng,
  metal: boolean,
  e206: boolean,
  occupied: boolean,
) {
  const top = (e206 ? e206Tops : deskTops)[Math.floor(4 * random())]!;
  const wood = metal ? 0xbf7742 : (e206 ? e206Frames : deskFrames)[Math.floor(4 * random())]!;
  const s = desk.seat;
  b.add("panel", 0xffffff, x + 0.17, y + 0.002, z, 1.16, 0.004, 0.86, 0, "shadow");
  b.add(
    "pillar",
    metal ? 0xd68a53 : top,
    x,
    y + desk.top - 0.031,
    z,
    desk.depth,
    0.031,
    desk.width,
    0,
    metal ? "plain" : "lacquer",
  );
  if (metal) b.box(walnut, x - 0.163, y + desk.top, z, 0.009, 0.001, 0.314);
  b.box(walnut, x, y + 0.569, z, 0.36, 0.021, 0.56);
  b.box(wood, x - 0.172, y + 0.59, z, 0.016, 0.139, 0.56);
  for (const side of [-1, 1]) {
    const v = z + side * 0.262;
    b.box(wood, x, y + 0.59, v, 0.36, 0.139, 0.022);
    if (metal) {
      b.box(0xe9e6db, x, y + 0.04, v, 0.071, 0.529, 0.036);
      b.box(0xe9e6db, x, y + (b.low ? 0 : 0.008), v, 0.369, b.low ? 0.055 : 0.047, 0.043);
      if (!b.low)
        for (const dir of [-1, 1]) b.box(0x676964, x + dir * 0.158, y, v, 0.06, 0.031, 0.047);
    } else if (b.low) b.box(wood, x, y, v, 0.29, 0.569, 0.033);
    else {
      for (const u of [-0.154, 0.154]) b.box(wood, x + u, y, v, 0.038, 0.569, 0.038);
      b.box(wood, x, y + 0.158, v, 0.28, 0.037, 0.027);
    }
  }
  if (!b.low) {
    if (!metal) b.box(wood, x - 0.156, y + 0.157, z, 0.03, 0.039, 0.49);
    if (random() < 0.46) books(b, x + 0.023, y + 0.59, z - 0.047, random, 1);
  }

  // Stiles run the whole height of the chair. The top rail is wider
  // than the lower one, leaving the characteristic slit below it.
  const u = x + 0.377 + random() * 0.014,
    v = z + random() * 0.044 - 0.022;
  if (metal) moldedChair(b, u, y, v);
  else {
    b.add("pillar", top, u, y + s - 0.028, v, 0.343, 0.028, 0.396, 0, "lacquer");
    for (const side of [-1, 1]) {
      const q = v + side * 0.17;
      b.box(wood, u + 0.164, y, q, 0.036, 0.854, 0.035);
      b.box(wood, u - 0.14, y, q, 0.034, s - 0.028, 0.035);
      if (!b.low) b.box(wood, u + 0.012, y + 0.369, q, 0.282, 0.043, 0.03);
    }
    b.box(wood, u + 0.164, y + 0.739, v, 0.026, 0.105, 0.306);
    b.box(wood, u + 0.164, y + 0.68, v, 0.024, 0.031, 0.306);
    if (!b.low) {
      b.box(wood, u + 0.164, y + 0.165, v, 0.024, 0.032, 0.306);
      b.box(wood, u - 0.14, y + 0.16, v, 0.024, 0.032, 0.306);
      b.box(wood, u + 0.153, y + 0.395, v, 0.025, 0.04, 0.306);
    }
  }
  // A pupil supplies their own book and pen. Consume every prop draw
  // either way so taking a seat never moves a later desk or chair.
  const surface = y + desk.top;
  if (random() < (b.low ? 0.36 : 0.64))
    books(
      b,
      x - 0.041,
      surface,
      z + 0.188,
      random,
      b.low ? 1 : 2 + Math.floor(random() * 3),
      occupied,
    );
  if (!b.low && random() < 0.43 && !occupied) {
    b.box(0x384d67, x + 0.048, surface, z - 0.059, 0.236, 0.006, 0.266);
    const paper =
      typeof document === "undefined" ? undefined : artwork(b, "paper", 320, 280, exerciseBook);
    b.add(
      "panel",
      0xfffae7,
      x + 0.048,
      surface + 0.006,
      z - 0.059,
      0.26,
      0.006,
      0.231,
      turn,
      paper,
    );
    const angle = Math.sin(x * 2.9 + z) * 0.61;
    b.box(0x314762, x + 0.055, surface + 0.012, z - 0.112, 0.141, 0.008, 0.008, angle);
    b.box(
      0xaabac1,
      x + 0.055 + 0.04 * Math.cos(angle),
      surface + 0.02,
      z - 0.112 - 0.04 * Math.sin(angle),
      0.032,
      0.002,
      0.004,
      angle,
    );
  }
  if (random() < 0.17) {
    const bottle = random() < 0.5 ? 0x78999b : 0xe2dfd4;
    if (occupied) return;
    b.add("column", bottle, x - 0.12, surface, z - 0.224, 0.068, 0.178, 0.068);
    b.add("column", 0x374d58, x - 0.12, surface + 0.178, z - 0.224, 0.065, 0.031, 0.065);
  }
}

// Preserve the actual aisles and seat rhythm through the adjacent windows.
// A continuous side support combines the desk and chair silhouettes here.
function rows(b: Builder, room: Room, p: Plan, detail: boolean, seats: PupilSeat[]) {
  const { y } = room;
  const e206 = room.fitOut === "E206";
  const metal = !e206 && room.variant % 3 === 2;
  const frame = e206 ? e206Frames[0]! : honey;
  const random = seeded(25793 + Math.imul(137, room.variant));
  for (const { z, width, zs } of p.banks)
    for (const x of p.xs) {
      if (detail) {
        for (const c of zs)
          table(
            b,
            x,
            y,
            c,
            random,
            metal,
            e206,
            seats.some((s) => s.x === x && s.z === c),
          );
      } else {
        const top = e206 ? e206Tops[0]! : maple;
        b.box(metal ? 0xd68a53 : top, x, y + 0.706, z, 0.4, 0.054, width);
        for (const side of [-1, 1])
          b.box(
            metal ? 0xe9e6db : frame,
            x + 0.176,
            y,
            z + side * (width / 2 - 0.061),
            0.657,
            0.706,
            0.04,
          );
        b.box(frame, x + 0.38, y + 0.405, z, 0.35, 0.035, width - 0.042);
        if (e206) b.box(walnut, x, y + 0.569, z, 0.36, 0.025, width);
        for (const c of zs) {
          if (e206) {
            for (const [height, rail] of [
              [0.729, 0.115],
              [0.65, 0.036],
            ] as const)
              b.box(frame, x + 0.55, y + height, c, 0.031, rail, 0.394);
          } else b.box(frame, x + 0.55, y + 0.44, c, 0.04, 0.412, 0.394);
        }
      }
    }
}

// The 2019 E206 close-up shows the equipment cabinet directly beneath
// the display, with a recessed panel and two banks of horizontal vents.
function equipmentCabinet(
  b: Builder,
  y: number,
  { x, z, w, d, h }: NonNullable<Plan["equipment"]>,
  detail: boolean,
) {
  const casing = 0xbbbbb0;
  const panelWidth = 1.21;
  const rim = (d - panelWidth) / 2;
  const face = x + w / 2;
  b.box(casing, x - 0.034, y, z, w - 0.068, h, d);
  b.box(casing, face - 0.034, y, z, 0.068, 0.139, d);
  b.box(0xcac9bf, face - 0.034, y + h - 0.098, z, 0.068, 0.098, d);
  for (const side of [-1, 1]) {
    const edge = z + (side * (panelWidth + rim)) / 2;
    b.box(casing, face - 0.034, y + 0.139, edge, 0.068, h - 0.237, rim);
  }
  b.box(0x999c93, face - 0.057, y + 0.139, z, 0.018, h - 0.237, panelWidth);
  for (const side of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const slotZ = z + side * 0.255;
      const slotY = y + h / 2 - 0.19 + 0.059 * i;
      b.box(0x666d65, face - 0.046, slotY, slotZ, 0.004, 0.019, 0.172);
      if (detail && !b.low)
        b.box(0xbec0b6, face - 0.039, slotY + 0.018, slotZ, 0.013, 0.004, 0.168);
    }
}

function podium(b: Builder, { y }: Room, { platform: a, lectern: l }: Plan, detail: boolean) {
  b.box(0x875637, a.x, y, a.z, a.w, a.h, a.d);
  b.box(0x9c704f, l.x, y + a.h, l.z, l.w - 0.11, 0.86, l.d - 0.12);
  b.box(0x724631, l.x, y + 1, l.z, l.w, 0.055, l.d);
  if (!detail) return;
  b.box(0xd29f6c, a.x, y + a.h - 0.022, a.z, a.w - 0.004, 0.023, a.d - 0.004, 0, "lacquer");
  b.box(0xdebd8d, a.x + a.w / 2 - 0.019, y + 0.055, a.z, 0.04, 0.029, a.d - 0.02);
  b.box(0x54382a, l.x, y + a.h, l.z, l.w - 0.056, 0.069, l.d - 0.062);
  for (const side of [-1, 1]) {
    b.box(0xb8824d, l.x + 0.256, y + 0.209, l.z + side * 0.537, 0.022, 0.791, 0.082);
    b.box(0x896344, l.x, y + 1.055, l.z + side * 0.638, 0.62, 0.085, 0.042);
  }
  b.box(0xba8a58, l.x + 0.26, y + 0.288, l.z, 0.019, 0.613, 0.918);
  b.box(0x414a49, l.x - 0.035, y + 1.055, l.z - 0.24, 0.294, 0.033, 0.47);
  b.box(0x29393b, l.x - 0.035, y + 1.088, l.z - 0.24, 0.266, 0.003, 0.438);
  books(b, l.x, y + 1.055, l.z + 0.33, seeded(922), 3);
}

function rear(b: Builder, room: Room, { center, storage: a, equipment }: Plan, detail: boolean) {
  const { right: x, y } = room;
  b.box(equipment ? 0x777b70 : 0xb9aba2, x - 0.032, y + 1.06, center, 0.064, 1.28, 4.5);
  const art =
    !equipment && detail && typeof document !== "undefined"
      ? artwork(b, "back", 1360, 368, bulletin)
      : undefined;
  const slate = equipment ? 0x293d34 : 0x24534e;
  b.box(art ? 0xffffff : slate, x - 0.064, y + 1.104, center, 4.41, 1.192, 0.019, -turn, art);
  if (equipment) {
    const air = room.back - 0.93;
    b.box(0xe8e5db, x - 0.103, y + 2.68, air, 0.206, 0.301, 1.09);
    b.box(0x656a67, x - 0.198, y + 2.688, air, 0.028, 0.046, 0.954);
    return;
  }
  if (!detail) {
    b.box(honey, a.x, y, a.z, a.w, a.h, a.d);
    return;
  }
  b.box(0x624737, x - 0.015, y, center, 0.03, a.h, a.d);
  b.box(walnut, a.x, y, a.z, a.w, 0.068, a.d);
  const step = (a.d - 0.028) / 9;
  for (const j of [0, 1, 2]) b.box(maple, a.x, y + 0.068 + 0.388 * j, a.z, a.w, 0.026, a.d);
  const random = seeded(537 + room.variant);
  for (let i = 0; i <= 9; i++) {
    const z = center + (i - 4.5) * step;
    b.box(honey, a.x + 0.01, y + 0.093, z, a.w - 0.02, 0.75, 0.028);
    if (i === 9) continue;
    for (const k of [0, 1]) {
      const h = y + 0.094 + 0.388 * k;
      if (random() < 0.29) continue;
      if (k === 0 || b.low) {
        b.box([0x859d95, 0xbca17d, 0xbcc3b4][i % 3]!, a.x, h, z + step / 2, 0.301, 0.254, 0.33);
        b.box(0x505649, a.x - 0.152, h + 0.16, z + step / 2, 0.006, 0.032, 0.105);
      } else {
        for (let j = 0; j < 4 + (i % 3); j++)
          b.box(
            bindings[Math.floor(random() * 6)]!,
            a.x,
            h,
            z + 0.055 + j * 0.045,
            0.211,
            0.225 + random() * 0.071,
            0.041,
          );
      }
    }
  }
  b.box(steel, x - 0.087, y + 1.054, center, 0.173, 0.033, 4.52);
}

// The diffusers are emissive surfaces. Their suspension hardware and the
// fan canopies meet the soffit without adding any dynamic light sources.
function overhead(b: Builder, room: Room, { center }: Plan, detail: boolean) {
  const { left, right, y, front, back } = room,
    ceil = y + 3.37;
  for (const i of [-1, 0, 1])
    for (const j of [-1, 0, 1]) {
      const x = (left + right) / 2 + i * (right - left) * 0.29,
        z = center + j * (back - front) * 0.32;
      if (detail) {
        for (const s of [-1, 1]) b.box(steel, x + s * 0.455, ceil - 0.347, z, 0.014, 0.347, 0.014);
        b.box(0xb6b7ae, x, ceil - 0.392, z, 1.235, 0.045, 0.344);
      }
      b.box(
        0xfffeed,
        x,
        ceil - (detail ? 0.404 : 0.045),
        z,
        1.202,
        detail ? 0.015 : 0.045,
        0.311,
        0,
        glow,
      );
    }
  if (!detail) return;
  for (const side of [-1, 1]) {
    const x = (left + right) / 2,
      z = center + side * (back - front) * 0.16;
    b.add("column", steel, x, ceil - 0.51, z, 0.023, 0.51, 0.023);
    b.add("column", 0xe3dece, x, ceil - 0.069, z, 0.127, 0.069, 0.127);
    b.add("column", 0xd6d3bd, x, ceil - 0.56, z, 0.226, 0.132, 0.226);
    b.add("column", 0xa09683, x, ceil - 0.575, z, 0.145, 0.015, 0.145);
    for (let k = 0; k < 3; k++) {
      const angle = (k * 2 * Math.PI) / 3 + side * 0.35 + room.variant * 0.71;
      b.add(
        "pillar",
        0xf7f1dc,
        x + 0.358 * Math.cos(angle),
        ceil - 0.524,
        z - 0.358 * Math.sin(angle),
        0.56,
        0.023,
        0.119,
        angle,
        "plain",
        0.115,
      );
    }
    const zLight = center + side * 1.19;
    for (const dir of [-1, 1])
      b.box(steel, left + 0.47, ceil - 0.883, zLight + dir * 0.485, 0.012, 0.883, 0.012);
    b.box(steel, left + 0.47, ceil - 0.934, zLight, 0.101, 0.051, 1.372);
    b.box(0xfff8d7, left + 0.47, ceil - 0.948, zLight, 0.079, 0.014, 1.337, 0, glow);
  }
}

type Pen = CanvasRenderingContext2D;
const sheetsByLibrary = new WeakMap<Builder["lib"], Map<string, Material>>();
const glow = new MeshBasicMaterial();
glow.name = "decal";

// Keep each illustration alive exactly as long as the shared Sculta library.
// Room changes reuse these canvases, including on the slower touch path.
function artwork(b: Builder, key: string, w: number, h: number, draw: (p: Pen) => void) {
  let sheets = sheetsByLibrary.get(b.lib);
  if (!sheets) sheetsByLibrary.set(b.lib, (sheets = new Map()));
  const old = sheets.get(key);
  if (old) return old;
  const scale = b.low ? 0.5 : 1;
  const texture = paint(w * scale, h * scale, (p) => {
    p.scale(scale, scale);
    draw(p);
  });
  const m = decal(texture);
  if (key === "header") m.alphaTest = 0.4;
  sheets.set(key, m);
  return m;
}

function exerciseBook(p: Pen) {
  const fold = p.createLinearGradient(0, 0, 320, 0);
  fold.addColorStop(0, "#fffff7");
  fold.addColorStop(0.46, "#fffef4");
  fold.addColorStop(0.5, "#aea898");
  fold.addColorStop(0.54, "#fffef4");
  fold.addColorStop(1, "#fffef9");
  p.fillStyle = fold;
  p.fillRect(0, 0, 320, 280);
  for (const x of [11, 171]) {
    p.fillStyle = "#b97c70";
    p.fillRect(x, 25, 138, 2);
    p.fillStyle = "#8aabba";
    for (let j = 0; j < 16; j++) p.fillRect(x, 42 + 14 * j, 138, 1);
  }
}

function header(p: Pen) {
  // This is a wall-mounted flag, not a school logo. Standard 30 × 20
  // construction, each smaller star points toward the large one.
  p.save();
  p.translate(624, 14);
  p.scale(9.6, 9.6);
  p.fillStyle = "#ce2e2e";
  p.fillRect(0, 0, 30, 20);
  p.fillStyle = "#ffdf56";
  for (const [x, y] of [
    [5, 5],
    [10, 2],
    [12, 4],
    [12, 7],
    [10, 9],
  ] as const) {
    const a = x === 5 ? -turn : Math.atan2(5 - y, 5 - x);
    const r = x === 5 ? 3 : 1;
    p.beginPath();
    for (let i = 0; i < 5; i++)
      p.lineTo(x + Math.cos(a + i * Math.PI * 0.8) * r, y + Math.sin(a + i * Math.PI * 0.8) * r);
    p.closePath();
    p.fill();
  }
  p.restore();
  p.textAlign = "center";
  p.textBaseline = "middle";
  p.font = "bold 145px STKaiti, KaiTi, serif";
  p.fillStyle = "#a92423";
  for (const [letter, offset] of [
    ["堅", -611],
    ["苦", -338],
    ["眞", 338],
    ["誠", 611],
  ] as const)
    p.fillText(letter, 768 + offset, 115);
  p.translate(768, 289);
  p.fillStyle = "#555959";
  p.beginPath();
  p.arc(0, 0, 74, 0, 4 * turn);
  p.fill();
  p.fillStyle = "#bfc2b7";
  p.beginPath();
  p.arc(0, 0, 71, 0, 4 * turn);
  p.fill();
  p.fillStyle = "#f7f6e9";
  p.beginPath();
  p.arc(0, 0, 67, 0, 4 * turn);
  p.fill();
  p.fillStyle = "#283538";
  p.font = "bold 15px sans-serif";
  for (let i = 0; i < 60; i++) {
    p.save();
    p.rotate((i * Math.PI) / 30);
    p.fillRect(-1, -64, 2, i % 5 === 0 ? 6 : 3);
    p.restore();
    if (i % 5 === 0)
      p.fillText(
        String(i / 5 || 12),
        49 * Math.sin((i * Math.PI) / 30),
        -49 * Math.cos((i * Math.PI) / 30) + 1,
      );
  }
  for (const [angle, len] of [
    [-55, 34],
    [60, 49],
  ] as const) {
    p.save();
    p.rotate((angle * Math.PI) / 180);
    p.fillRect(-2, -len, 4, len + 6);
    p.restore();
  }
  p.fillStyle = "#a52927";
  p.fillRect(-1, -7, 2, 60);
}

function bulletin(p: Pen) {
  slate(p, 1360, 368, 81);
  hand(p, "湘 江 两 岸", 65, 90, 50, yellow);
  hand(p, "观察与写作", 66, 163, 36);
  hand(p, "从山脚到江心，远近景色有什么变化？", 65, 247);
  hand(p, "用一段话，写出江水的颜色。", 67, 306);
  // An original chalk landscape on the rear board.
  p.strokeStyle = "#b0decc";
  p.lineWidth = 4;
  p.beginPath();
  p.moveTo(670, 216);
  for (const [x, y] of [
    [740, 127],
    [794, 181],
    [890, 67],
    [990, 180],
    [1050, 126],
    [1157, 198],
    [1206, 144],
    [1299, 212],
  ] as const)
    p.lineTo(x, y);
  p.stroke();
  p.strokeStyle = rose;
  p.beginPath();
  p.arc(1097, 78, 38, 0, 4 * turn);
  p.stroke();
  p.strokeStyle = chalk;
  p.beginPath();
  for (let i = 0; i < 5; i++) {
    p.moveTo(685 + 122 * i, 252);
    p.quadraticCurveTo(746 + 122 * i, 193, 807 + 122 * i, 252);
  }
  p.moveTo(672, 208);
  p.lineTo(1310, 208);
  p.stroke();
  for (let i = 0; i < 14; i++) p.fillRect(697 + i * 44, 270 + 18 * (i % 3), 24 + (i % 4) * 16, 3);
}

// Only the nearest room has detailed boards. Repurpose its three texture
// slots when crossing between rooms, even after visiting the entire school.
const boards = new WeakMap<
  Builder["lib"],
  Map<string, { room: Room; mat: ReturnType<typeof decal> }>
>();
function lessonMaterial(b: Builder, room: Room, part: "left" | "screen" | "right") {
  let slots = boards.get(b.lib);
  if (!slots) boards.set(b.lib, (slots = new Map()));
  const prev = slots.get(part);
  if (prev) {
    if (prev.room !== room) {
      const texture = prev.mat.map!;
      paintLesson((texture.image as HTMLCanvasElement).getContext("2d")!, room, part);
      texture.needsUpdate = true;
      prev.room = room;
    }
    return prev.mat;
  }
  const screen = part === "screen";
  const width = b.low ? 768 : 1152;
  const height = screen ? (width * 9) / 16 : Math.round((width * 584) / 960);
  const mat = decal(
    paint(width, height, (p) => paintLesson(p, room, part)),
    !screen,
  );
  slots.set(part, { room, mat });
  return mat;
}

const boardGreen = 0x265853;

function teach(b: Builder, room: Room, { center }: Plan, detail: boolean) {
  const { left: x, y } = room;
  const front = (
    tint: number,
    u: number,
    v: number,
    h: number,
    w: number,
    d: number,
    y0: number,
    mat: Material = "plain",
  ) => b.box(tint, x + v, y + y0, center - u, w, h, d, turn, mat);
  if (room.fitOut !== "E206") front(steel, 0, 0.031, 1.294, 6.156, 0.062, 0.986);
  front(0x272e31, 0, 0.092, 1.236, 2.04, 0.066, 1.024);
  const full = detail && typeof document !== "undefined";
  const screen = full ? lessonMaterial(b, room, "screen") : glow;
  front(0xffffff, 0, 0.13, 1.117, 1.986, 0.011, 1.09, screen);
  if (detail) {
    b.add(
      "column",
      0x515553,
      x + 0.031,
      y + 2.571 - 0.031,
      center,
      0.37,
      0.062,
      0.37,
      0,
      "plain",
      0,
      turn,
    );
    front(0xb72828, 0, 0.029, 0.478, 0.722, 0.058, 2.786);
    if (full)
      front(0xffffff, 0, 0.065, 0.976, 3.904, 0.003, 2.33, artwork(b, "header", 1536, 384, header));
  }
  for (const side of [-1, 1]) {
    const u = 2.029 * side;
    if (room.fitOut === "E206") front(0x777b70, u, 0.035, 1.294, 2.055, 0.07, 0.986);
    const slateFace = full ? lessonMaterial(b, room, side < 0 ? "left" : "right") : undefined;
    front(slateFace ? 0xffffff : boardGreen, u, 0.074, 1.215, 1.995, 0.026, 1.028, slateFace);
    if (!detail) continue;
    front(0xada599, u, 0.086, 0.04, 2.055, 0.171, 0.988);
    front(0x677171, u, 0.098, 0.024, 2.028, 0.028, 2.239);
    front(0xd2d4c3, u + 0.939 * side, 0.136, 0.043, 0.138, 0.059, 1.028);
    for (let j = 0; j < 3; j++)
      front(
        [0xf5f0dc, 0xe5b6aa, 0xf2d889][j]!,
        u - 0.225 + j * 0.087,
        0.13,
        0.013,
        0.067,
        0.013,
        1.028,
      );
    front(0x474846, side * 2.03, 0.0925, 0.301, 0.201, 0.185, 2.466);
    front(0x303637, side * 2.03, 0.187, 0.269, 0.169, 0.016, 2.482);
    const ac = side * 3.246;
    front(0xe8e5db, ac, 0.117, 0.306, 1.121, 0.234, 2.69);
    front(0x656a67, ac, 0.2, 0.058, 0.961, 0.082, 2.665);
    front(0xf2edda, ac, 0.212, 0.017, 0.981, 0.084, 2.667);
  }
}

// The offline Sculta assembly includes the original unoccupied desk props.
export function furnish(b: Builder, room: Room, detail: boolean, populated = false) {
  const plan = deskPlan(room);
  const seats = detail && populated ? pupilSeats(room, b.low, plan) : [];
  rows(b, room, plan, detail, seats);
  if (plan.equipment) equipmentCabinet(b, room.y, plan.equipment, detail);
  else podium(b, room, plan, detail);
  teach(b, room, plan, detail);
  rear(b, room, plan, detail);
  overhead(b, room, plan, detail);
  return seats;
}
