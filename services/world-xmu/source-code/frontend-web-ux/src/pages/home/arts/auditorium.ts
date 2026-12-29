import { base, frame, ivory, level, west, type Site } from "./frame";
import { galleryEdge, wingBack, wingFront, wingReturns, wings } from "./chair-plan";
import {
  aisleOffset,
  auditoriumSeats,
  course,
  houseCentre as cx,
  rakeEnd,
  rakeStart,
} from "./seats";

const y = level(1),
  apron = y + 0.6,
  upper = level(2),
  top = level(3);
const panel = "#a46138",
  maple = "#cc8d52",
  walnut = "#78432c",
  dark = "#4c3024";
const carpet = "#8b2930",
  mustard = "#ffe0a8";
const half = 10.05,
  l = cx - half,
  r = cx + half;
const rear = 32.58,
  back = 5.32;

function rakedStalls(s: Site) {
  // Looking down the hall, +Z goes towards the three control-room windows.
  // The same 24 risers support the two flaring aisles. This keeps the lip
  // of each bench level with the aisle even if the player walks diagonally.
  s.at(frame(west, cx, rakeStart, Math.PI));
  const deck = s.floor.flight(s.c, 0, 0, half * 2, course, 24, base + upper, 0.135, 3);
  deck.hint = "演出厅 · 两侧楼梯向上通往后排";
  s.at(west);
  for (let i = 0; i < 24; i++) {
    const z = rakeStart + i * course,
      h = apron + (i + 1) * 0.135;
    s.box(cx, z + course / 2, 2 * half, course, y - 0.03, h, "#89482c");
    const axis = aisleOffset(Math.floor(i / 2) + 1);
    const prev = aisleOffset(Math.floor(i / 2));
    const offset = prev + (axis - prev) * (0.5 + 0.5 * (i % 2));
    for (const sign of [-1, 1]) {
      const x = cx + sign * offset;
      s.box(x, z + 0.015, 1.39, 0.033, h - 0.013, h + 0.003, "#c48a4f");
      s.box(x, z - 0.004, 0.169, 0.014, h - 0.099, h - 0.032, dark);
      s.box(x, z - 0.013, 0.123, 0.012, h - 0.084, h - 0.045, mustard);
    }
  }
  // The outside legs of the angled rows project beyond the straight stair.
  // Build their platforms in the same local axes as the seats and armrests.
  for (const row of wings) {
    if (row.seats[0]!.row === 1) continue;
    const h = row.y - base;
    s.at(row.axes);
    s.slab(row.start, row.end, wingFront, wingBack, h, 3, "#89482c", h - apron);
  }
  s.at(west);
  s.slab(l, r, rakeEnd, rear, upper, 4, "#8b4e32");
  s.zone(l, r, rakeEnd, rear, upper, "演出厅 · 后排   左右边廊可往观海露台");
  s.wall(cx, rear + 0.1, half * 2, 0.2, y, top, panel);
  for (const x of [cx - 3.65, cx, cx + 3.65]) {
    s.box(x, rear - 0.046, 3.09, 0.116, upper + 0.49, upper + 2.28, "#67442c");
    s.box(x, rear - 0.114, 2.86, 0.061, upper + 0.57, upper + 2.18, "#526061");
    s.box(x - 0.413, rear - 0.148, 0.047, 0.025, upper + 0.57, upper + 2.18, "#533d2c");
    s.box(x, rear - 0.11, 3.17, 0.29, upper + 0.43, upper + 0.535, maple);
  }
  for (const x of [cx - 5.49, cx - 1.825, cx + 1.825, cx + 5.49])
    s.box(x, rear - 0.064, 0.44, 0.148, upper, top - 0.35, "#d6c5ab");
  s.box(cx, rear - 0.13, half * 2, 0.12, top - 0.671, top - 0.601, mustard);
}

function reveal(s: Site, x: number, z: number, side: number, width: number) {
  const sign = -side;
  for (const end of [-1, 1]) {
    s.box(
      x + 0.076 * sign,
      z + end * (width / 2 + 0.033),
      0.18,
      0.089,
      apron,
      apron + 2.59,
      walnut,
    );
    // The leaves sit open against the reveal. A clear sightline leads
    // through both actual side entries, including the doors by the stage.
    s.box(
      x - 0.37 * sign,
      z + end * (width / 2 - 0.048),
      0.738,
      0.064,
      apron,
      apron + 2.49,
      walnut,
    );
    s.box(
      x - 0.65 * sign,
      z + end * (width / 2 - 0.118),
      0.055,
      0.064,
      apron + 0.81,
      apron + 1.29,
      "#cead6e",
    );
  }
  s.box(x + 0.068 * sign, z, 0.196, width + 0.16, apron + 2.53, apron + 2.65, walnut);
  s.box(x + 0.124 * sign, z, 0.117, 0.55, apron + 2.746, apron + 2.989, "#303831");
  s.label(
    "出 口",
    x + 0.188 * sign,
    z,
    apron + 2.868,
    0.447,
    0.149,
    (sign * Math.PI) / 2,
    "#157958",
    "#e6ffdb",
  );
}

function side(s: Site, sign: number) {
  const x = cx + sign * half,
    ix = cx + sign * galleryEdge;
  const post = frame(west, x + sign * 0.1, 0, -Math.PI / 2);
  s.at(post);
  s.wall((back + rear) / 2, 0, rear - back, 0.2, y, apron, panel);
  s.span(
    back,
    rear,
    0,
    apron,
    upper,
    [
      [8.72, 1.98],
      [14.95, 2.45],
    ],
    panel,
  );
  s.span(back, rear, 0, upper, top, [[28.46, 2.08]], panel);
  s.at(west);
  reveal(s, x, 8.72, sign, 1.98);
  reveal(s, x, 14.95, sign, 2.45);
  // Vertical timber wall panels. The interval at each stage exit stays
  // clear at body height and is continuous above the lintel.
  for (let j = 0; j < 54; j++) {
    const z = back + 0.26 + j * 0.501;
    const door = Math.abs(z - 8.72) < 1.13 || Math.abs(z - 14.95) < 1.37;
    s.box(
      x - sign * 0.03,
      z,
      0.076,
      0.054,
      door ? apron + 2.65 : apron,
      upper,
      j % 2 ? walnut : "#874422",
    );
    if (Math.abs(z - 28.46) > 1.12)
      s.box(x - sign * 0.009, z, 0.032, 0.021, upper, top - 0.34, "#754121");
  }
  for (const z of [6.62, 17.2, 26.79]) {
    s.column(x + sign * 0.064, z, 0.354, upper, top - 0.31, "#ae7448", false);
  }
  // In the empty-house views the high timber skirt screens the gallery
  // chairs. A slender rail above the coping stays below a seated sightline.
  const a = back + 0.24,
    b = rakeEnd;
  s.slab(Math.min(ix, x), Math.max(ix, x), a, b, upper, 4, "#986039", 0.2);
  s.zone(Math.min(ix, x), Math.max(ix, x), a, b, upper, "演出厅 · 上层边廊   向后走到过道");
  const w = b - a;
  s.wall(ix, (a + b) / 2, 0.12, w, upper - 0.245, upper + 0.858, panel);
  s.box(ix, (a + b) / 2, 0.148, w, upper + 0.858, upper + 0.898, walnut);
  s.box(ix, (a + b) / 2, 0.043, w, upper + 1.006, upper + 1.038, "#a88452");
  for (let z = a + 0.2; z < b; z += 0.412) {
    s.box(ix - sign * 0.061, z, 0.022, 0.017, upper - 0.245, upper + 0.858, walnut);
  }
  for (let j = 0; j <= 18; j++)
    s.box(ix, a + (w * j) / 18, 0.032, 0.032, upper + 0.89, upper + 1.022, "#745231");
  s.block(ix, (a + b) / 2, 0.135, w, upper + 0.858, upper + 1.05);
  s.wall((ix + x) / 2, a, 0.02 + half - galleryEdge, 0.102, upper, upper + 1.02, panel);
  // Fill the enclosed return beneath the high gallery. It tapers with the
  // shrinking side blocks, keeping the last stair at full usable width.
  for (const [lo, hi, dx] of wingReturns) {
    s.wall(cx + (sign * (half + dx)) / 2, (lo + hi) / 2, half - dx, hi - lo, y, upper, panel);
    for (let z = lo + 0.167; z < hi - 0.02; z += 0.412) {
      s.box(cx + sign * (dx - 0.012), z, 0.036, 0.026, apron, upper, walnut);
    }
  }
}

function entrance(s: Site) {
  // The old exhibition slab is below. Along each side of the stage a short
  // rise links the exterior foyer to the level apron, clear of the platea.
  for (const sign of [-1, 1]) {
    const x = cx + sign * 11.94;
    const l = x - 1.9,
      r = x + 1.9;
    s.slab(l, r, 4.36, 17.47, apron, 3, "#ae7141", 0.602);
    s.zone(l, r, 4.36, 17.47, apron, "演出厅 · 舞台侧门");
    for (let j = 0; j < 3; j++) {
      const z = 18.55 - 0.36 * j,
        h = y + 0.2 * (j + 1);
      s.box(x, z - 0.18, 3.8, 0.36, y, h, "#ae7141");
      s.box(x, z - 0.021, 3.8, 0.043, h - 0.029, h + 0.002, "#d0a779");
    }
    s.floor.flight(s.c, x, 18.55, 3.8, 0.36, 3, base + apron, 0.2, 3).hint =
      sign > 0 ? "演出厅入口 · 上三级台阶后左转" : "演出厅入口 · 上三级台阶后右转";
    s.slab(sign > 0 ? l : 0.2, sign > 0 ? 28 : r, 16.98, rear + 0.1, upper, 4, "#b0a68d");
    s.zone(l, r, 17.02, rear + 0.1, upper, "演出厅 · 上层入口");
  }
  // The foyer has a real double opening. Both leaves are shown folded
  // open, with a timber plaque and a tile wall like the opening photo.
  s.at(frame(west, 27.87, 20.66, Math.PI / 2));
  s.span(
    -14.81,
    16.35,
    0,
    y,
    upper,
    [
      [-10, 2.5],
      [1, 2.51],
    ],
    ivory,
  );
  s.span(-14.81, 16.35, 0, upper, top, [[-7.8, 2.1]], ivory);
  for (const d of [-1, 1]) {
    const u = 1 + d * 1.17;
    s.box(u, -0.57, 0.082, 1.11, y + 0.023, y + 2.466, "#ad6838");
    s.box(u, -0.57, 0.094, 1.018, y + 0.098, y + 2.394, "#b97642");
    s.box(u - 0.082 * d, -0.99, 0.069, 0.048, y + 0.94, y + 1.313, "#c8aa75");
    s.box(1 + d * 1.263, 0, 0.093, 0.31, y, y + 2.577, walnut);
  }
  s.box(1, 0.16, 4.113, 0.124, y + 2.863, y + 3.56, "#af6d43");
  s.label("李成义 · 张治华音乐厅", 1, 0.233, y + 3.216, 3.869, 0.493, 0, "transparent", "#fff1cc");
  s.label("音乐厅  ·  楼上观众席", -7.8, 0.146, upper + 2.89, 3.36, 0.46, 0, "#664334", "#f4dba8");
  s.at(west);
  // The cross passage faces a panelled wall on entry. Mark the turn
  // before the three short steps as well as the exit from the stalls.
  s.label("观众席  ·  上台阶  →", 24.27, 19.66, y + 1.93, 2.2, 0.37, Math.PI / 2, walnut, mustard);
  s.label(
    "下台阶  ·  展厅  →",
    27.744,
    14.95,
    apron + 1.91,
    2.3,
    0.39,
    -Math.PI / 2,
    walnut,
    mustard,
  );
  s.label("观众席", 24.27, 14.95, apron + 2.99, 1.64, 0.36, Math.PI / 2, walnut, mustard);
  s.box(28.9, 19.66, 5.12, 2.395, y + 0.001, y + 0.011, carpet);
}

export function house(s: Site) {
  s.at(west, "426 音乐厅");
  entrance(s);
  s.wall(cx, back - 0.118, 20.41, 0.236, y, top, panel);
  s.slab(l, r, back, 15.3, apron, 3, "#cc935a", 0.6);
  s.zone(l, r, back, 15.3, apron, "李成义·张治华音乐厅 · 舞台");
  s.slab(l, r, 15.3, rakeStart, apron, 3, carpet, 0.6);
  s.zone(l, r, 15.3, rakeStart, apron, "演出厅 · 前排");
  s.box(cx, 15.324, 20.07, 0.042, apron, apron + 0.004, "#c3a66e");
  for (const sign of [-1, 1]) side(s, sign);
  rakedStalls(s);
  s.c.scene.userData.artDetail?.(true);
  auditoriumSeats(s, y);
  s.c.scene.userData.artDetail?.(false);
}
