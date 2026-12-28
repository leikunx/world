import * as T from "three";
import { approach } from "./campus-approaches";
import { type Campus, disk } from "./campus";
import { doors, pave, entrancePlinth, plinth } from "./college-kit";
import { phaseTwoSites } from "./college-scenes";
import { dewangGlazing } from "./dewang-entrance";
import { GradedPaving } from "./graded-paving";
import { filmEastCourt, filmNorthCourt, filmSouthCourt } from "./haiyun-film-courts";
import { terrainHeight } from "./relief";
import { drawSportsSouth } from "./haiyun-sports-south";

const porcelain = "#eeeeeb",
  ceramic = "#ac4c34",
  granite = "#b3b4b1",
  windowBlue = "#416374",
  steel = "#273e49";
type Block = (typeof phaseTwoSites)[keyof typeof phaseTwoSites];

// These details dress the exterior of the surveyed GLB lots. Keep the GLB
// storey heights, internal light wells and the existing ground-floor level.
function anchor(c: Campus, b: Block) {
  c.place(b.x, b.z, b.yaw);
  c.base = terrainHeight(b.x, b.z) + 0.12;
}
function exterior(c: Campus, b: Block, side: "north" | "south" | "east" | "west") {
  anchor(c, b);
  const angle = { north: Math.PI, south: 0, east: Math.PI / 2, west: -Math.PI / 2 }[side];
  const p = c.project((Math.sin(angle) * b.width) / 2, (Math.cos(angle) * b.depth) / 2);
  c.place(p.x, p.z, b.yaw + angle);
  return side === "north" || side === "south" ? b.width : b.depth;
}

function fins(c: Campus, x: number, bottom: number, top: number, width: number, pitch: number) {
  const n = Math.round(width / pitch);
  const h = top - bottom;
  c.box(x, (bottom + top) / 2, 0.48, width, h, 0.44, windowBlue);
  for (let j = 1; j < Math.ceil(h / 2); j++)
    c.box(x, bottom + j * 2, 0.744, width, 0.086, 0.168, steel);
  for (let i = 0; i <= n; i++) {
    const u = x + width * (i / n - 0.5);
    c.box(u, (bottom + top) / 2, 0.91, 0.43, h + 0.4, 0.81, porcelain);
    if (c.high) c.box(u - 0.194, (bottom + top) / 2, 1.28, 0.079, h + 0.35, 0.14, "#a4aead");
  }
}

function sports(c: Campus) {
  const { sports: hall, sportsSouth } = phaseTwoSites;
  const h = hall.floors * 4.8;
  for (const side of ["north", "east", "west"] as const) {
    const w = exterior(c, hall, side);
    const n = Math.round(w / 5.3);
    plinth(c, 0, 0.27, w + 0.54, 0.79, 3.18, granite);
    c.solid(0, 0.35, w, 0.84, h);
    c.box(0, 4.67, 0.22, w + 0.5, 3.09, 0.61, ceramic);
    for (let j = 0; j < n; j++) {
      const x = w * ((j + 0.5) / n - 0.5);
      c.box(x, 1.38, 0.69, (w / n) * 0.7, 2.53, 0.14, steel);
      c.box(x, 4.57, 0.565, (w / n) * 0.83, 2.13, 0.23, windowBlue);
      if (c.high)
        for (const dx of [-1, 0, 1]) {
          c.box(x + dx, 4.57, 0.71, 0.068, 2.13, 0.068, steel);
          c.box(x, 5.22 + dx * 0.14, 0.75, (w / n) * 0.83, 0.077, 0.16, granite);
        }
    }
    c.box(0, 3.05, 0.56, w + 1.16, 0.42, 1.23, porcelain);
    fins(c, 0, 6.19, h + 0.53, w, 1.34);
    if (side === "east") pave(c, 0, 4.17, w + 1.2, 6.67, "#adb1ae");
  }
  const w = exterior(c, sportsSouth, "south");
  plinth(c, 0, 0.47, w, 1.19, 5.88, ceramic);
  c.solid(0, 0.55, w, 1.1, h);
  fins(c, 0, 5.86, h + 0.41, w - 0.54, 1.39);
  c.box(0, 12.57, -0.66, w, 3.1, 2.04, granite);
  c.rooftop = true;
  c.box(0, 14.18, -0.32, w, 0.39, 2.67, porcelain);
  c.rooftop = false;
  drawSportsSouth(c);
}

// The shorter east block wraps a retained banyan. A rounded upper gallery
// projects beyond the masonry on a flared, glazed stair core ("智慧树").
const podium = new T.Shape();
podium.moveTo(-15.91, -9);
podium.lineTo(15.99, -9);
podium.lineTo(15.99, -13);
podium.quadraticCurveTo(15.5, -18.5, 10.7, -17.7);
podium.bezierCurveTo(3.1, -15.7, 2.85, -11.78, -6.9, -15.3);
podium.quadraticCurveTo(-15.91, -19, -15.91, -12.5);
podium.closePath();
const gallery = new T.Shape();
gallery.moveTo(-16.31, -7.5);
gallery.lineTo(14.2, -7.5);
gallery.lineTo(14.2, 2.3);
gallery.lineTo(21.3, 2.3);
gallery.quadraticCurveTo(25.4, 2.3, 25.4, -2.6);
gallery.lineTo(25.4, -20.6);
gallery.quadraticCurveTo(25.4, -25.4, 20.3, -25.4);
gallery.lineTo(17.1, -25.4);
gallery.bezierCurveTo(10.4, -25.4, 10.4, -11.81, -5.84, -16.67);
gallery.quadraticCurveTo(-16.31, -20.43, -16.31, -12.81);
gallery.closePath();
function slab(plan: T.Shape) {
  return new T.ExtrudeGeometry(plan, { depth: 1, bevelEnabled: false, curveSegments: 14 }).rotateX(
    -Math.PI / 2,
  );
}
const brickWing = slab(podium),
  glassWing = slab(gallery);

function filmEast(c: Campus) {
  anchor(c, phaseTwoSites.filmEast);
  const outline = podium.getPoints(12).map(({ x, y }) => {
    const p = c.project(x, -y);
    return [p.x, p.z] as [number, number];
  });
  c.game.obstacles.push({ ...c.project(0, 13), w: 34, d: 11, height: 14.6, outline });
  c.add(brickWing, 0, -1, 0, 1, 15.58, 1, steel);
  for (let i = 0; i < 4; i++)
    c.add(brickWing, 0, -1 + 3.74 * i, 0, 1, i === 0 ? 3.71 : 2.3, 1.013, ceramic);
  c.add(glassWing, 0, 14.26, 0, 1, 0.58, 1, porcelain);
  c.add(glassWing, 0, 14.83, 0, 0.985, 3.52, 0.981, windowBlue);
  c.support(16.17, 7.12, 0, 0.6, 14.21, 20.96, windowBlue);
  c.solid(16.41, 0, 0.98, 20.96, 14.48);
  for (let i = -6; i <= 6; i++) c.support(16.68, 7.18, i * 1.62, 0.49, 14.56, 0.41, porcelain);
  c.rooftop = true;
  c.add(glassWing, 0, 18.31, 0, 1, 0.65, 1, porcelain);
  c.rooftop = false;
  const x = 19.46,
    z = 18.9;
  c.support(x, 7.04, z, 2.53, 14.97, 2.53, windowBlue, 0, disk);
  c.solid(x, z, 4.87, 4.87, 14.28);
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9,
      dx = Math.sin(a),
      dz = Math.cos(a);
    c.support(x + 2.56 * dx, 5.57, z + 2.56 * dz, 0.113, 11.57, 0.14, porcelain, a);
    c.box(x + 3.24 * dx, 12.72, z + 3.24 * dz, 0.153, 3.52, 0.15, granite, a, 0, 0.42);
    if (i % 2 === 0)
      c.box(x + 3.49 * dx, 12.84, z + 3.49 * dz, 0.12, 3.53, 0.17, steel, a, 0, 0.62);
    if (i > 4 && i < 14)
      c.support(x + 2.58 * dx, 4.56, z + 2.58 * dz, 0.932, 9.71, 0.29, porcelain, a);
  }
  for (let i = 0; i < 5; i++) c.add(disk, x, 2.33 + i * 2.51, z, 2.59, 0.14, 2.59, granite);
  for (let j = 0; j < 12; j++) c.box(25.06, 16.49, 0.09 + j * 1.83, 0.13, 3.49, 0.117, steel);
  for (let j = 0; j < 5; j++) c.box(15.23 + j * 1.55, 16.49, 24.91, 0.11, 3.49, 0.16, steel);
  filmEastCourt(c, -5.2, 23.7);
}

function filmWest(c: Campus) {
  const b = phaseTwoSites.filmWest,
    h = b.floors * 3.72;
  for (const side of ["north", "south"] as const) {
    const north = side === "north";
    const w = exterior(c, b, side);
    plinth(c, 0, 0.31, w, 0.85, 4.13, north ? ceramic : steel);
    c.solid(0, 0.52, w, 1.1, h);
    if (!north) c.box(0, (h + 4.12) / 2, 0.34, w, h - 4.1, 0.57, windowBlue);
    c.box(0, h, 0.73, w + 0.47, 0.29, 1.55, porcelain);
    const gap = north ? 15 : 21,
      band = (w - gap) / 2;
    for (const s of [-1, 1]) {
      const x = (s * (gap + band)) / 2;
      fins(c, x, 4.25, h, band - 0.27, 1.52);
      if (!north || s < 0)
        for (let i = 1; i <= 4; i++) c.box(x, 4.2 + i * 3.6, 1.17, band, 0.23, 0.48, porcelain);
    }
    if (north) {
      // Front, returns, and the inset masonry are separate planes. The
      // existing lot behind the frame still owns the wall and light well.
      c.box(0, 10.71, 0.19, gap, 13.14, 0.29, "#553e37");
      for (const s of [-1, 1]) {
        c.box(s * 7.25, 10.85, 2.35, 0.66, 13.27, 4.22, "#9f523d");
        c.box(s * 7.25, 10.85, 4.52, 0.77, 13.39, 0.22, ceramic);
      }
      c.box(0, 17.53, 2.35, 15.24, 0.62, 4.22, "#965540");
      c.box(0, 17.57, 4.52, 15.28, 0.55, 0.22, ceramic);
      c.box(0, 4.37, 1.63, 15.14, 0.41, 2.75, ceramic);
      c.solid(0, 1.71, 15.21, 2.57, 4.31);
      fins(c, 0, 17.47, h, gap - 0.29, 1.51);
      for (const [i, top] of [9.85, 9.12, 8.58, 7.78].entries()) {
        const x = (i - 1.5) * 3.32;
        c.box(x, (top + 4.57) / 2, 1.21, 3.11, top - 4.57, 0.9, "#8f513e");
        c.box(x, top - 0.04, 1.23, 3.17, 0.16, 0.96, "#ac7160");
        c.box(x, 17.13, 2.34, 0.16, 0.2, 4.19, "#85513e");
      }
      c.box(0, 3.18, 2.98, 12.88, 2.01, 0.22, windowBlue);
      for (let i = -5; i <= 5; i++) c.box(i * 1.24, 3.18, 3.12, 0.073, 1.95, 0.17, steel);
      plinth(c, 0, 2, 15, 1.91, 2.27, ceramic);
      for (let i = -1; i <= 1; i++) doors(c, i * 2.08, 0.14, 3.13, 1.88, 1.96);
      c.box(0, 2.27, 3.31, 6.91, 0.19, 0.83, granite);
      // The north entry projects into the sloping square. Keep the
      // landing at the three door sills and step down to the paving.
      entrancePlinth(c, 0, 3.78, 7.19, 1.34, 0.14, granite);
      approach(c, 0, 4.45, 6.15, 7.19, c.base! + 0.14, 3, granite);
      plinth(c, 4.43, 4.8, 0.46, 3.64, 0.58, "#a8a5a0");
      c.box(4.43, 0.61, 4.8, 0.51, 0.09, 3.68, "#c5c1b8");
      c.solid(4.43, 4.8, 0.51, 3.68, 0.8, true, c.base! + 0.655);
      filmNorthCourt(c);
      c.rooftop = true;
      c.box(0, 17.91, 2.38, 15.3, 0.18, 4.36, ceramic);
      c.rooftop = false;
    } else {
      for (let j = -6; j <= 6; j++) c.box(j * 1.65, 13.18, 0.78, 0.091, 18.1, 0.25, steel);
      for (let j = 1; j < 5; j++) c.box(0, 4.19 + 3.53 * j, 0.84, gap, 0.24, 0.56, porcelain);
      for (let j = 0; j < 3; j++) doors(c, j * 3.6, 0.12, 1.08, 3.33, 3.08);
      entrancePlinth(c, 3.6, 1.68, 11.42, 1.28, 0.12, granite);
      approach(c, 3.6, 2.32, 3.31, 11.42, c.base! + 0.12, 2, granite);
      filmSouthCourt(c);
    }
  }
}

function dewangA(c: Campus) {
  const b = phaseTwoSites.dewangA,
    h = b.floors * 3.72;
  exterior(c, b, "east");
  const summit = h - 1.5;
  plinth(c, 0, 0.27, 32.4, 0.93, h, porcelain);
  c.solid(0, 0.47, 32.4, 1.03, h);
  c.box(0, h - 0.45, 1.18, 32.28, 0.79, 2.09, porcelain);
  c.box(0, h - 1.18, 1.07, 28.4, 0.41, 1.85, "#d4d5d2");
  c.box(0, (summit + 0.75) / 2, 0.95, 22.82, summit - 0.75, 0.46, "#59808d");
  for (let i = -9; i <= 9; i++) c.box(i * 1.18, 8.98, 1.23, 0.092, 16.03, 0.13, steel);
  for (let i = 1; i < 12; i++) c.box(0, 1.45 * i, 1.24, 22.77, 0.088, 0.13, steel);
  for (const s of [-1, 1]) {
    const x = s * 8.87;
    for (let j = -2; j <= 2; j++) c.box(x + j * 1.04, 9.18, 1.78, 0.37, 15.81, 1.29, ceramic);
    for (let j = 0; j < 6; j++) c.box(x, 1.41 + 3.04 * j, 1.93, 4.81, 0.18, 0.57, "#8e372b");
    for (const j of [-1, 1]) {
      const u = s * 6.91 + j * 0.73;
      plinth(c, u, 5.02, 1.09, 1.11, 6.84, "#e2dbcc");
      c.box(u, 0.56, 5.02, 1.23, 1.13, 1.22, granite);
      c.solid(u, 5.02, 1.22, 1.22, 6.84);
    }
  }
  const sill = 0.75;
  const innerStone = "#d5c9b7";
  const screenFrame = "#743b2d";
  for (const side of [-1, 1]) {
    const jamb = side * 5.56;
    plinth(c, jamb, 1.53, 1.07, 1.39, 5.3, innerStone);
    c.solid(jamb, 1.53, 1.07, 1.39, 5.3);
    const screen = side * 3.65;
    c.box(screen, 2.9, 1.44, 1.86, 4.29, 0.18, "#53382e");
    for (const edge of [-1, 1]) {
      c.box(screen + edge * 0.92, 2.9, 1.61, 0.13, 4.29, 0.26, screenFrame);
      c.box(screen, 2.9 + edge * 2.1, 1.61, 1.86, 0.1, 0.26, screenFrame);
    }
    c.box(screen, 2.9, 1.58, 0.081, 4.19, 0.12, screenFrame);
    for (let row = 0; row < 6; row++) {
      const center = 1.28 + row * 0.65;
      for (const lane of [-1, 1])
        for (const diagonal of [-1, 1])
          c.box(
            screen + lane * 0.43,
            center,
            1.57,
            0.82,
            0.048,
            0.06,
            "#a66c55",
            0,
            diagonal * 0.78,
          );
    }
    c.solid(screen, 1.53, 1.97, 0.42, 5.05);
  }
  c.box(0, 5.53, 1.53, 12.19, 0.53, 1.39, innerStone);
  c.box(0, 4.2, 1.45, 5.46, 1.54, 0.16, "#41606a");
  c.box(0, 3.43, 1.53, 5.54, 0.105, 0.22, screenFrame);
  for (const u of [-2.72, -0.9, 0.9, 2.72]) c.box(u, 4.2, 1.55, 0.091, 1.54, 0.14, screenFrame);
  dewangGlazing(c, sill, 1.54, 5.48, 2.68, "#36545e");
  for (let i = -18; i <= 18; i++) c.box(i * 0.497, 6.62, 3.46, 0.13, 0.31, 5.18, "#9e462c");
  for (let i = 0; i < 12; i++) c.box(0, 6.586, 1.04 + i * 0.44, 18.02, 0.24, 0.115, "#9e462c");
  c.rooftop = true;
  c.box(0, 6.99, 3.47, 19.05, 0.58, 5.56, "#933928");
  c.box(0, 7.41, 3.51, 19.84, 0.25, 6.06, ceramic);
  c.rooftop = false;
  const paving = new GradedPaving(c);
  paving.box(0, 0.019, 12.39, 23.86, 0, 9.26, "#b6b2a9");
  paving.finish();
  entrancePlinth(c, 0, 3.61, 17.56, 5.36, sill, "#c6bcaf");
  approach(c, 0, 6.29, 11.15, 17.56, c.base! + sill, 5, "#a9a295");
}
function dewangB(c: Campus) {
  const b = phaseTwoSites.dewangB,
    h = b.floors * 3.72;
  for (const side of ["west", "north"] as const) {
    const north = side === "north";
    const w = exterior(c, b, side);
    const span = north ? 24.6 : 21.84;
    const frame = Math.min(w, north ? 39.2 : 30.08);
    if (north) {
      const opening = 6.48;
      const wing = (frame - opening) / 2;
      for (const s of [-1, 1]) {
        const u = (s * (opening + wing)) / 2;
        plinth(c, u, 0.34, wing, 0.96, 3.8, granite);
        c.solid(u, 0.47, wing, 1.14, h);
      }
    } else {
      plinth(c, 0, 0.34, frame, 0.96, 3.8, granite);
      c.solid(0, 0.47, frame, 1.14, h);
    }
    c.box(0, (h + 3.72) / 2, 0.28, frame, h - 3.72, 0.72, porcelain);
    c.box(0, 10.94, 0.75, span, 14.47, 0.31, windowBlue);
    c.rooftop = true;
    c.box(0, h + 0.26, 0.84, frame + 0.53, 0.39, 2.1, porcelain);
    c.rooftop = false;
    for (let j = -5; j <= 5; j++) {
      if (!north || Math.abs(j) > 1) c.box(j * 2.47, 1.82, 0.85, 1.52, 2.27, 0.21, steel);
      c.box((j * span) / 10, 10.91, 1.19, 0.49, 14.55, 0.65, ceramic);
    }
    for (let j = 1; j < 4; j++) c.box(0, 3.71 + j * 3.62, 0.99, span, 0.32, 0.17, steel);
    if (!north) continue;
    for (let j = 0; j <= 4; j++)
      c.box(0, 3.72 + j * 3.61, 1.15, span + 0.66, 0.69, 0.41, porcelain);
    for (const s of [-1, 1]) {
      const x = s * 14.11;
      c.box(x, 10.96, 0.86, 2.94, 14.4, 0.31, "#453e39");
      for (let i = 0; i < 26; i++)
        c.box(x, 4.03 + i * 0.555, 1.21, 2.94, 0.144, 0.56, "#847264", 0, 0, 0.21);
    }
    const sill = 0.45;
    const head = 3.19;
    const stoneFrame = "#bdbab0";
    for (const s of [-1, 1]) {
      plinth(c, s * 3.35, 1.1, 0.79, 1.21, head, stoneFrame);
      c.solid(s * 3.35, 1.1, 0.79, 1.21, head);
    }
    c.box(0, 3.465, 1.1, 7.49, 0.55, 1.21, stoneFrame);
    c.box(0, 3.205, 1.12, 6.05, 0.064, 1.09, "#91928d");
    dewangGlazing(c, sill, 0.92, 5.71, 2.66, "#324e58");
    c.rooftop = true;
    c.box(0, 3.72, 1.74, 7.87, 0.37, 2.61, ceramic);
    c.rooftop = false;
    entrancePlinth(c, 0, 1.295, 7.42, 0.91, sill, "#b7b4a9");
    approach(c, 0, 1.75, 2.76, 7.42, c.base! + sill, 3, "#a8a69c");

    // The west run and north apron meet at the same grade along their seam.
    // Positive u points west in the north facade frame.
    const westInner = b.width / 2 + 0.87;
    const westOuter = westInner + 6.14;
    const east = -14.165;
    const join = 0.82;
    const northEdge = 13.625;
    const southEdge = -b.depth + 0.565;
    const paving = new GradedPaving(c);
    const color = "#b6b2a9";
    paving.box(
      (east + westOuter) / 2,
      0.019,
      (join + northEdge) / 2,
      westOuter - east,
      0,
      northEdge - join,
      color,
    );
    paving.box(
      (westInner + westOuter) / 2,
      0.019,
      (southEdge + join) / 2,
      westOuter - westInner,
      0,
      join - southEdge,
      color,
    );
    paving.finish();
  }
}

export function phaseTwoColleges(c: Campus) {
  sports(c);
  filmEast(c);
  filmWest(c);
  dewangA(c);
  dewangB(c);
}
