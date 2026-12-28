import { revisedGround } from "./edition";
import { type Builder, facade } from "./kit";
import type { Room } from "./desk-plan";
import { decal, paint } from "./materials";
import { gallery } from "./gallery-plan";
import {
  chengSouth as wing,
  chengdeEntry as entry,
  chengdeTerrace as terrace,
  eastLanding,
  formerEntryRails,
  terraceRailSections,
  levelY,
  wall,
} from "./school-plan";
import { head, sillHeight } from "./school-windows";

export const granite = 0x858885;
const edge = 0xb7b6ac,
  iron = 0x656f70;

// Stroke paths on a 20 by 20 square, read from the lake. Raised lettering
// keeps the three green characters on the editable Sculta assembly too.
const characters = [
  // 成
  [
    [3, 6, 18, 5],
    [3, 6, 3, 13, 1.5, 18],
    [3, 10, 8.5, 10, 8, 15, 6, 14.3],
    [10, 1, 11, 8, 13, 13, 17, 18, 18, 18, 19, 14],
    [17, 8, 14, 13, 9, 18],
    [14, 1, 16, 3],
  ],
  // 德
  [
    [5, 1, 1, 5],
    [5.5, 6, 1, 11],
    [3.6, 8, 3.6, 19],
    [7, 3, 18, 3],
    [12.5, 1, 12.5, 6],
    [7.5, 6, 7.5, 9.5, 17.5, 9.5, 17.5, 6, 7.5, 6],
    [10.8, 6, 10.8, 9.5],
    [14.2, 6, 14.2, 9.5],
    [6.5, 12, 19, 12],
    [7.5, 14.5, 6, 17.5],
    [10, 14.5, 10, 17.8, 11, 18.5, 15, 18.5, 15.6, 16.7],
    [12, 13.6, 13.5, 15.4],
    [17, 14.5, 19, 17],
  ],
  // 樓
  [
    [1, 6, 7, 6],
    [4.2, 1, 4.2, 19],
    [4, 7, 1, 14],
    [4.5, 8, 7, 11.5],
    [9, 2.6, 17.5, 2.6, 17.5, 7, 9, 7, 9, 2.6],
    [7.5, 4.8, 19, 4.8],
    [9, 9, 17.5, 9, 17.5, 11, 9, 11, 9, 9],
    [13.2, 1, 13.2, 11],
    [7.5, 13.6, 19, 13.6],
    [12, 11, 10, 15.5, 18, 19],
    [16.5, 13.5, 14.5, 16.4, 11.5, 18, 7.5, 18.9],
  ],
];
function lettering(b: Builder, z: number) {
  const x = wing.right,
    s = 0.05;
  for (const [i, glyph] of characters.entries()) {
    const y = 13.8 - i * 1.72;
    b.box(0x804732, x + 0.195, y - 0.59, z, 0.105, 1.18, 1.18);
    b.box(0xc28a6e, x + 0.25, y - 0.55, z, 0.033, 1.1, 1.1, 0, "stone");
    for (const line of glyph) {
      for (let j = 2; j < line.length; j += 2) {
        const u = line[j - 2]!,
          v = line[j - 1]!,
          du = line[j]! - u,
          dv = v - line[j + 1]!;
        const thickness = i ? 0.053 : 0.073;
        b.add(
          "block",
          0x066745,
          x + 0.283,
          y + (10 - v + dv / 2) * s - thickness / 2,
          z + (10 - u - du / 2) * s,
          Math.hypot(du, dv) * s + thickness * 0.72,
          thickness,
          0.042,
          Math.PI / 2,
          "plain",
          0,
          Math.atan2(dv, du),
        );
      }
    }
  }
}

function displays(b: Builder, z: number) {
  const front = facade(b, wing.right, z, Math.PI / 2);
  front("block", 0x504743, 0, 3.36, 0.194, 1.03, 5.57, 0.1);
  if (typeof document !== "undefined") {
    const sign = decal(
      paint(144, 768, (p, w, h) => {
        p.fillStyle = "#5f5653";
        p.fillRect(0, 0, w, h);
        p.strokeStyle = p.fillStyle = "#fff6e4";
        p.lineWidth = 3;
        p.beginPath();
        p.arc(w / 2, 61, 35, 0, 2 * Math.PI);
        p.stroke();
        p.textAlign = "center";
        p.textBaseline = "middle";
        p.font = "bold 38px STKaiti, KaiTi, serif";
        p.fillText("明", w / 2, 62);
        const words = Array.from("明德中学中加国际课程中心");
        p.font = "bold 35px STSong, serif";
        words.forEach((text, i) => p.fillText(text, w / 2, 144 + 52 * i));
      }),
    );
    front("block", 0xffffff, 0, 3.4, 0.248, 0.96, 5.49, 0.012, sign);
  }
  // The notice boards retain their frames and sheets without reproducing
  // the photographs, names or timetables in the original displays.
  for (const i of [0, 1]) {
    const u = 0.61 + 2.88 * i;
    front("block", 0x685950, u, 1.34, 0.197, 2.8, 1.37, 0.105);
    front("block", 0xf3e7d8, u, 1.409, 0.255, 2.68, 1.23, 0.02);
    front("block", 0xa63031, u, 2.4, 0.27, 2.68, 0.226, 0.02);
    front("block", 0xc0b195, u, 2.711, 0.216, 2.84, 0.055, 0.179);
    for (let j = 0; j < 4; j++) {
      const sheet = u + (j - 1.5) * 0.646;
      front("block", i ? 0xd8dce1 : 0xd2e1dc, sheet, 1.47, 0.272, 0.616, 0.874, 0.02);
      if (b.low) continue;
      for (let r = 0; r < 5; r++) {
        front(
          "block",
          r ? 0xa9b1ad : 0x8e6562,
          sheet,
          2.22 - r * 0.155,
          0.282,
          r ? 0.529 : 0.305,
          0.024,
          0.007,
        );
      }
    }
  }
}

function classroomReveals(b: Builder, room: Room) {
  const z = wing.rear;
  const y = room.y + sillHeight;
  const height = head - sillHeight;
  const center = (room.left + room.right) / 2;
  // Fit the returns to the two existing four-light sashes so the interior
  // keeps the transparent panes and their original transom positions.
  const centerPier = 0.55;
  const outerReveal = 0.39;
  const oldWidth = (room.right - room.left - 2 * outerReveal - centerPier) / 2;
  const lightWidth = oldWidth / 4;
  const inset = lightWidth * 0.55;
  const width = oldWidth - 2 * inset;
  const sash = 0x414b4a;
  for (const side of [-1, 1]) {
    const x = center + (side * (centerPier + oldWidth)) / 2;
    for (const end of [-1, 1]) {
      const overlap = 0.045;
      const pier = x + (end * (oldWidth - inset + overlap)) / 2;
      b.box(0xb36951, pier, y - 0.09, z - 0.05, inset + overlap, height + 0.09, 0.26, 0, "brick");
      b.box(sash, x + (end * width) / 2, y, z - 0.056, 0.076, height, 0.085);
    }
    for (const offset of [-lightWidth, 0, lightWidth])
      b.box(sash, x + offset, y, z - 0.05, 0.065, height, 0.055);
    b.box(sash, x, y + height - 0.56, z - 0.05, width, 0.07, 0.057);
  }
}

// The two continuous stone piers flank the narrow row of landing windows.
function stairWindowPiers(b: Builder) {
  const { x, a, b: end } = wing.stair;
  const span = end - a;
  const opening = span * 0.31;
  const pier = (span - 0.37 - opening) / 2;
  for (const side of [-1, 1])
    b.box(
      granite,
      x + (side * (opening + pier)) / 2,
      0.71,
      wing.rear + 0.02,
      pier,
      levelY(wing.n) - 0.8,
      0.38,
      0,
      "stone",
    );
}

// Stone courses wrap around the corner under the classroom windows.
// The stairwell borrows daylight at half floors, so the beams stop either side.
function southWindows(b: Builder) {
  const z = wing.rear,
    hi = levelY(wing.n);
  const start = wing.sections[1]!.a;
  b.box(
    0xaaa69d,
    (start + wing.right) / 2,
    0,
    z + 0.05,
    wing.right - start + 0.4,
    0.71,
    0.21,
    0,
    "stone",
  );
  b.box(edge, (start + wing.right) / 2, 0.71, z + 0.072, wing.right - start + 0.413, 0.046, 0.221);
  stairWindowPiers(b);
  for (const section of wing.sections) {
    if (!section.rooms.length) continue;
    const x = (section.a + section.b) / 2,
      width = section.b - section.a;
    for (const post of [section.a, x, section.b])
      b.box(granite, post, 0.71, z + 0.059, 0.45, hi - 0.71, 0.289, 0, "stone");
    for (const r of section.rooms) {
      classroomReveals(b, r);
      if (r.y <= gallery.floor) continue;
      b.box(granite, x, r.y - 0.465, z + 0.04, width, 0.48, 0.271, 0, "stone");
      b.box(0xa5a7a2, x, r.y + 0.93, z + 0.17, 0.91, 0.079, 0.34);
      b.box(0xc6c0af, x, r.y + 1, z + 0.252, 0.77, 0.67, 0.172);
      b.add(
        "column",
        0x767572,
        x - 0.052,
        r.y + 1.318,
        z + 0.35,
        0.486,
        0.027,
        0.486,
        0,
        "plain",
        Math.PI / 2,
      );
      if (!b.low)
        for (let i = -2; i <= 2; i++)
          b.box(0xa9a8a1, x - 0.052, r.y + 1.325 + i * 0.079, z + 0.366, 0.458, 0.022, 0.015);
    }
  }
}

function entrySlope(
  b: Builder,
  left: number,
  right: number,
  za: number,
  zb: number,
  ya: number,
  yb: number,
) {
  const angle = Math.atan2(ya - yb, zb - za),
    h = 0.55;
  b.add(
    "block",
    0xbcbab0,
    (left + right) / 2,
    (ya + yb) / 2 - (h * (1 + Math.cos(angle))) / 2,
    (za + zb) / 2 - (h * Math.sin(angle)) / 2,
    right - left,
    h,
    Math.hypot(yb - ya, zb - za),
    0,
    "stone",
    angle,
  );
}

function entrance(b: Builder) {
  const { west, divider, east, foot, grade, tread, rise, upperFoot, summit, top, landing } = entry;
  const width = east - west,
    x = (east + west) / 2;
  const floor = gallery.floor;
  // Meet the paved lakeside footpath at grade in front of both runs.
  b.box(0xc1bfb7, x + 0.33, -0.02, foot + 0.87, width + 2.02, grade + 0.02, 1.74, 0, "stone");
  const stairX = (west + divider) / 2,
    stairWidth = divider - west;
  for (let i = 0; i < 9; i++) {
    const z = i < 6 ? foot - i * tread : upperFoot - (i - 6) * tread;
    const height = grade + (i + 1) * rise;
    b.box(0xb4afa6, stairX, 0, z - tread / 2, stairWidth, height, tread, 0, "stone");
    b.box(0x696962, stairX, height - 0.026, z - 0.018, stairWidth - 0.054, 0.028, 0.039);
  }
  const end = foot - 6 * tread;
  const middle = grade + 6 * rise;
  b.box(
    0xc1bfb7,
    stairX,
    0,
    (upperFoot + end) / 2,
    stairWidth,
    middle,
    end - upperFoot,
    0,
    "stone",
  );
  entrySlope(b, divider, east, summit, foot, top, grade);
  b.box(edge, x, 0, (landing + summit) / 2, width, top, summit - landing, 0, "stone");
  entrySlope(b, west, east, eastLanding.south, landing, floor, top);
  b.box(
    0xdcd7c9,
    x,
    0,
    (eastLanding.south + eastLanding.north) / 2,
    width,
    floor,
    eastLanding.south - eastLanding.north,
    0,
    "gallery",
  );
  for (const [u, start, stop] of formerEntryRails) {
    function handrail(a: number, c: number, ya: number, yc: number) {
      for (const lift of [0.14, 0.88]) {
        const size = lift > 0.5 ? 0.061 : 0.036;
        b.beam("block", iron, [u, ya + lift, a], [u, yc + lift, c], size);
      }
      const count = Math.ceil((c - a) / (b.low ? 0.42 : 0.225));
      for (let i = 0; i < count; i++) {
        const t = i / count,
          w = i % 5 ? 0.027 : 0.051;
        b.box(iron, u, ya + (yc - ya) * t - 0.012, a + t * (c - a), w, 0.901, w);
      }
    }
    if (start < summit) {
      handrail(start, landing, floor, top);
      handrail(landing, summit, top, top);
      handrail(summit, stop, top, grade);
    } else {
      handrail(summit, upperFoot, top, middle);
      handrail(upperFoot, end, middle, middle);
      handrail(end, stop, middle, grade);
    }
    b.box(iron, u, grade, stop, 0.055, 0.89, 0.055);
  }
}

function currentEntrance(b: Builder) {
  const { west, divider, east, foot, upperFoot, summit, landing, grade, top, tread } = entry;
  const { stairsEast, apronSouth, stairsNorth, sideEast, middle } = terrace;
  function paving(left: number, right: number, north: number, south: number, height: number) {
    b.box(
      0xc3c0b6,
      (left + right) / 2,
      -0.02,
      (north + south) / 2,
      right - left,
      height + 0.02,
      south - north,
      0,
      "stone",
    );
  }
  function run(right: number, start: number, count: number, bottom: number, top: number) {
    const x = (west + right) / 2;
    const width = right - west;
    const base = -0.02;
    const noseDepth = 0.06;
    const noseHeight = 0.012;
    for (let i = 0; i < count; i++) {
      const front = start - i * tread;
      const y = bottom + ((top - bottom) * (i + 1)) / count;
      const nose = front - noseDepth / 2;
      // The pale dressed edge caps the dark stone face. Join the three
      // solids at their faces so the edge stays visible on the way down.
      b.box(
        0xa19f95,
        x,
        base,
        front - (tread + noseDepth) / 2,
        width,
        y - base,
        tread - noseDepth,
        0,
        "stone",
      );
      b.box(0x6e706a, x, base, nose, width, y - noseHeight - base, noseDepth, 0, "stone");
      b.box(0xc8c5b9, x, y - noseHeight, nose, width, noseHeight, noseDepth, 0, "stone");
    }
  }
  paving(west, stairsEast + 0.19, foot, apronSouth, grade);
  run(stairsEast, foot, 6, grade, middle);
  paving(west, stairsEast, upperFoot, stairsNorth, middle);

  // The low paved side joins the open landing. The short upper ramp then
  // climbs alongside the entrance treads, inside its two stainless rails.
  const width = sideEast - stairsEast;
  const roll = Math.atan2(grade - middle, width);
  const h = 0.33;
  b.add(
    "block",
    0xc3c0b6,
    (stairsEast + sideEast + h * Math.sin(roll)) / 2,
    (middle + grade - h * (1 + Math.cos(roll))) / 2,
    (upperFoot + stairsNorth) / 2,
    Math.hypot(width, grade - middle),
    h,
    stairsNorth - upperFoot,
    0,
    "stone",
    0,
    roll,
  );
  run(divider, upperFoot, 3, middle, top);
  entrySlope(b, divider, east, summit, upperFoot, top, middle);
  paving(west, east, landing, summit, top);
  entrySlope(b, west, east, eastLanding.south, landing, gallery.floor, top);
  paving(west, east, eastLanding.north, eastLanding.south, gallery.floor);

  // A pale round tube carries the bright edge even in the shaded entrance.
  for (const [x, start, stop, ya, yb] of terraceRailSections) {
    for (const lift of [0.42, 0.88])
      b.beam(
        "column",
        lift > 0.5 ? 0xf2f4f3 : 0xcbd1d2,
        [x, ya + lift, start],
        [x, yb + lift, stop],
        lift > 0.5 ? 0.048 : 0.026,
      );
    const count = Math.ceil((stop - start) / 0.25);
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const diameter = i === 0 || i === count ? 0.053 : 0.027;
      b.add(
        "column",
        0xd6dddd,
        x,
        ya + (yb - ya) * t - 0.012,
        start + (stop - start) * t,
        diameter,
        0.9,
        diameter,
      );
    }
  }
}

export function chengdeFacade(b: Builder) {
  const { right, rear, front, n, z, depth } = wing;
  const wallDepth = rear - front + wall,
    mid = rear - wallDepth / 2,
    h = levelY(n);
  b.box(0xc7795b, right + 0.129, 0, mid, 0.053, h - 0.06, wallDepth, 0, "brick");
  b.add("gable", 0xf6f2e7, right + 0.365, h + 0.483, z, 0.066, depth * 0.125, depth - 0.19);
  for (let k = 1; k < n; k++)
    b.box(0xc4795e, right + 0.155, levelY(k) - 0.42, mid, 0.018, 0.45, wallDepth - 0.1, 0, "brick");
  for (const v of [rear - 0.127, front - wall + 0.138])
    b.box(granite, right + 0.105, 0, v, 0.27, h - 0.09, 0.406, 0, "stone");
  b.box(0xa9a598, right + 0.15, 0, mid, 0.181, 0.695, wallDepth, 0, "stone");
  b.box(edge, right + 0.15, 0.695, mid, 0.236, 0.061, wallDepth);
  lettering(b, rear - 2.99);
  displays(b, rear - 2.99);
  southWindows(b);
  if (revisedGround) currentEntrance(b);
  else entrance(b);
}
