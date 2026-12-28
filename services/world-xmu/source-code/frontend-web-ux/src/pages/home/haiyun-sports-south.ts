import { BoxGeometry, BufferGeometry, Float32BufferAttribute } from "three";
import type { Campus } from "./campus";
import { doors, entrancePlinth, pave, plinth } from "./college-kit";
import { footingLevel } from "./foundation";
import { sportsSouthEntrance as entrance } from "./haiyun-sports-south-frame";
import { walks } from "./walk-surfaces";

const mortar = "#514c44";
const coping = "#cec2ac";
const tread = "#828888";
const paving = "#a3a29a";
const stones = ["#8c8070", "#a09584", "#736d64", "#8b8680"];

// Adjacent stones share their irregular vertices. Inset each face from the
// joints so the continuous wall behind it supplies the recessed mortar.
function stonePanels() {
  const faces = stones.map(() => [] as number[]);
  const columns = 5;
  const rows = 4;
  const vertex = (col: number, row: number) => {
    const shift = col === 0 || col === columns ? 0 : Math.sin(col * 11.7 + row * 4.9) * 0.34;
    const rise = row === 0 || row === rows ? 0 : Math.cos(col * 6.3 + row * 8.7) * 0.29;
    return [(col + shift) / columns - 0.5, (row + rise) / rows];
  };
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const corners = [
        vertex(col, row),
        vertex(col + 1, row),
        vertex(col + 1, row + 1),
        vertex(col, row + 1),
      ];
      const x = corners.reduce((sum, p) => sum + p[0]!, 0) / corners.length;
      const y = corners.reduce((sum, p) => sum + p[1]!, 0) / corners.length;
      const outer = corners.map(([u, v]) => [x + (u! - x) * 0.92, y + (v! - y) * 0.93, 0]);
      const ridge = 0.006 + ((row * 7 + col * 3) % 5) * 0.003;
      const face = faces[(col * 3 + row + Math.floor(col / 2)) % faces.length]!;
      for (let k = 0; k < outer.length; k++)
        face.push(...outer[k]!, ...outer[(k + 1) % outer.length]!, x, y, ridge);
    }
  }
  return faces.map((positions) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    return geometry;
  });
}

const panels = stonePanels();
function facing(
  c: Campus,
  u: number,
  v: number,
  bottom: number,
  top: number,
  span: number,
  yaw: number,
) {
  const sections = Math.round(span / 1.95);
  const width = span / sections;
  for (let i = 0; i < sections; i++) {
    const along = (i + 0.5) * width - span / 2;
    for (let tone = 0; tone < panels.length; tone++)
      c.add(
        panels[tone]!,
        u + along * Math.cos(yaw),
        bottom,
        v - along * Math.sin(yaw),
        width,
        top - bottom,
        1,
        stones[(tone + i) % stones.length]!,
        yaw,
      );
  }
}

function retainingPlanter(c: Campus, side: number, sill: number, toe: number) {
  const back = 1.72;
  const depth = toe - back;
  const mid = (toe + back) / 2;
  const width = 4.64;
  const inner = entrance.width / 2;
  const u = side * (inner + width / 2);
  const stoneTop = sill - 0.09;
  const top = sill + 0.66;
  const bottom = -0.42;
  plinth(c, u, mid, width, depth, stoneTop, mortar);
  facing(c, side * inner - side * 0.002, mid, bottom, stoneTop, depth, (-side * Math.PI) / 2);
  facing(
    c,
    side * (inner + width) + side * 0.002,
    mid,
    bottom,
    stoneTop,
    depth,
    (side * Math.PI) / 2,
  );
  facing(c, u, toe + 0.002, bottom, stoneTop, width, 0);
  c.box(u, (top + stoneTop - 0.15) / 2, mid, width, top - stoneTop - 0.15, depth, "#909594");
  c.box(u, top - 0.155, mid, width - 0.45, 0.06, depth - 0.45, "#696a44");
  for (const edge of [-1, 1]) {
    c.box(u + edge * (width / 2 - 0.145), top - 0.075, mid, 0.29, 0.15, depth, coping);
    c.box(u, top - 0.075, mid + edge * (depth / 2 - 0.145), width - 0.58, 0.15, 0.29, coping);
  }
  c.solid(u, mid, width, depth, top - bottom, true, c.base! + top);
  walks(c).wall(c, u, mid, width, depth, c.base! + bottom, c.base! + top);

  const { base, seed } = c;
  c.base = base! + top - 0.125;
  c.seed = 6599 + side;
  c.tree(u - side * 0.48, 4.57, true, 0.57);
  c.tree(u + side * 0.39, 6.68, true, 0.43);
  c.seed = seed;
  c.base = base;
}

function approachFill(c: Campus, toe: number, foot: number) {
  const { apron, width } = entrance;
  const length = apron - toe;
  const center = (toe + apron) / 2;
  const frontHeight = 25.21;
  const base = c.base!;
  const at = c.project(0, center);
  const bottom = footingLevel(at.x, at.z, width, length, c.axis) - base;
  const slab = new BoxGeometry(width, 1, length);
  const points = slab.getAttribute("position");
  for (let i = 0; i < points.count; i++) {
    const t = points.getZ(i) / length + 0.5;
    points.setY(i, points.getY(i) < 0 ? bottom : foot - base + t * (frontHeight - foot));
  }
  slab.computeVertexNormals();
  c.add(slab, 0, 0, center, 1, 1, 1, paving);
  walks(c).slope(c, 0, apron, width, length, frontHeight, frontHeight - foot, 0);
  const end = 22.9;
  pave(c, 0, (apron + end) / 2, width, end - apron, paving);
}

export function drawSportsSouth(c: Campus) {
  const { crest, courses, rise, run, sill, width, lanes, door } = entrance;
  const relative = sill - c.base!;
  const toe = crest + courses * run;
  const foot = sill - courses * rise;
  approachFill(c, toe, foot);

  const landingBack = 1.1;
  entrancePlinth(c, 0, (landingBack + crest) / 2, width, crest - landingBack, relative, tread);
  walks(c).flight(c, 0, toe, width, run, courses, sill, rise);
  for (let k = 0; k < courses; k++) {
    const v = crest + k * run;
    const top = relative - k * rise;
    plinth(c, 0, v + run / 2, width, run, top, tread);
    c.box(0, top - 0.017, v + run - 0.019, width, 0.034, 0.038, "#b8b7ad");
  }
  for (const side of [-1, 1]) retainingPlanter(c, side, relative, toe);

  // The three closed glazed bays share one exterior platform. The masonry
  // jambs and door leaves block passage at their visible plane.
  const hood = 5.65;
  const doorHeight = 2.04;
  const head = c.base! + hood + 0.09;
  const surfaces = walks(c);
  for (const u of lanes) {
    const h = hood - relative - 0.09;
    c.box(u, relative + h / 2, 1.134, 5.01, h, 0.15, "#273e49");
    c.box(u, relative + h / 2, 1.221, 4.85, h - 0.12, 0.089, "#415a61");
    for (const dx of [-1.78, -1.1, 1.1, 1.78])
      c.box(u + dx, relative + h / 2, 1.283, 0.074, h - 0.04, 0.075, "#273e49");
    for (const y of [relative + 0.92, relative + doorHeight])
      c.box(u, y, 1.29, 4.89, 0.062, 0.097, "#273e49");
    doors(c, u, relative, 1.24, 1.93, doorHeight);
    c.box(u, hood, 1.37, 5.09, 0.18, 0.64, "#eeeeeb");
    for (const [v, span, depth] of [
      [1.215, 5.01, 0.23],
      [door - 0.1, 2.12, 0.2],
    ] as const) {
      c.solid(u, v, span, depth, hood + 0.09, true, head);
      surfaces.wall(c, u, v, span, depth, sill, head);
    }
  }
}
