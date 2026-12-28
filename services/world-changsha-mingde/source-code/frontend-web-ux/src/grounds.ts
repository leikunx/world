import { gymCourtApproach, gymEastPaving, gymPavingDepth, gymWalkWay } from "./gym-walk";
import { MeshStandardMaterial } from "three";
import { boxJunction, gateZ, zebraZ } from "./box-junction";
import { eastGateHatching, eastStreetPosts } from "./east-street";
import { laterBend, beforeStand, originalPlan, revisedGround } from "./edition";
import { aroundField } from "./field-plan";
import { perimeter, southGate, versePath, isVerseSection } from "./fixtures";
import { forecourtPaving, forecourtSeal } from "./forecourt-paving";
import { gymParkingBeds, gymParkingTint, renderGymParkingApron } from "./gym-parking-apron";
import { verticalPanel } from "./landmark-signs";
import { type Builder, facade } from "./kit";
import { northStepsPaving, northStepsPavingDepth } from "./north-steps-paving";
import { poetryWallVerge } from "./poetry-wall-verge";
import { renderRoadJunctionSegment } from "./road-junctions";
import { survey, boundary, pathWidth, line, type Point } from "./site";
import { renderSouthCrossRoad, southCrossRoadWay } from "./south-cross-road";

const dormParkingWay = 470178202;

export function grounds(b: Builder) {
  const xs = boundary.map((p) => p[0]),
    zs = boundary.map((p) => p[1]);
  const x = Math.min(...xs),
    z = Math.min(...zs),
    w = Math.max(...xs) - x,
    d = Math.max(...zs) - z;
  b.add("parcel", 0x9eb371, x + w / 2, -4.5, z + d / 2, w, 4.5, d, 0, "grass");
  b.add("parcel", 0xf0e8d7, x + w / 2, -5.6, z + d / 2, w + 1.3, 1.2, d + 1.3);
  for (const way of survey) {
    if (laterBend && way.id === String(southCrossRoadWay)) {
      renderSouthCrossRoad(b);
      continue;
    }
    if (laterBend && way.id === gymWalkWay) {
      const paving = revisedGround ? [gymEastPaving, gymCourtApproach] : [gymEastPaving];
      for (const { x, z, top, length, width } of paving)
        b.box(0xd3d1c8, x, top - gymPavingDepth, z, length, gymPavingDepth, width, 0, "path");
      continue;
    }
    const path = way.p;
    const street = way.kind === "residential",
      width = pathWidth(way.kind);
    if (!width || ["470178150", "470178144", "470178197"].includes(way.id)) continue;
    // The dormitory parking spur is surveyed as asphalt at service-road width.
    const asphalt = street || (laterBend && way.id === String(dormParkingWay));
    path.slice(1).forEach((p, i) => {
      const prev = path[i]!;
      if (!revisedGround || !renderRoadJunctionSegment(b, way.id, i))
        b.path(
          asphalt ? 0x888888 : 0xd3d1c8,
          prev,
          p,
          width,
          street ? 0.078 : 0.065,
          0.12,
          asphalt ? "asphalt" : "path",
        );
      if (i && street)
        b.add("column", 0x888888, prev[0], -0.04, prev[1], 7.55, 0.115, 7.55, 0, "asphalt");
    });
  }
  if (laterBend) {
    for (const { x, z, top, length, width, angle } of northStepsPaving) {
      b.box(
        0xd3d1c8,
        x,
        top - northStepsPavingDepth,
        z,
        length,
        northStepsPavingDepth,
        width,
        angle,
        "path",
      );
    }
    gymParking(b);
  }
  if (revisedGround) {
    // 24ba3fa3bc09 and eeb737c5ab4c show asphalt continuing from the
    // threshold into the campus bend. Span the gap from the inside edge
    // of the stone apron to the two road legs, clear of the tree verges.
    const approach = facade(b, ...southGate);
    const west = -4.08,
      east = 7.4,
      inner = -9.34,
      outer = -5.02;
    approach(
      "block",
      0x888888,
      (west + east) / 2,
      -0.05,
      (inner + outer) / 2,
      east - west,
      0.12,
      outer - inner,
      "asphalt",
    );
  }
  // Fill around the medallion and the two guide strips. Overlaying them
  // on the grey pavement produces depth banding from high flight.
  function field(x0: number, x1: number, offset: number, depth: number) {
    b.box(0xb7bbbc, (x0 + x1) / 2, 0.05, -34 + offset, x1 - x0, 0.081, depth, 0, "plaza");
  }
  field(82, 108.6, 0, 16.8);
  field(125.4, 148, 0, 16.8);
  for (const side of [-1, 1]) {
    field(82, 148, side * 10.2, 3.6);
    field(82, 85.5, side * 12.6, 1.2);
    field(146.5, 148, side * 12.6, 1.2);
    field(82, 148, side * 20.375, 14.35);
    b.box(0xb78e80, 116, 0.05, -34 + side * 12.6, 61, 0.091, 1.2, 0, "paving");
  }
  // The bands switch to the same square module as the seal bed, so every
  // corner is flush and lands on a joint.
  function border(outer: number, inner: number, tint: number) {
    const width = (outer - inner) / 2,
      mid = (outer + inner) / 4;
    const { x, z } = forecourtSeal;
    for (const dir of [-1, 1]) {
      b.box(tint, x + dir * mid, 0.05, z, width, 0.093, outer, 0, "paving");
      b.box(tint, x, 0.05, z + dir * mid, inner, 0.093, width, 0, "paving");
    }
  }
  border(16.8, 13.2, 0xb28878);
  border(13.2, 12, 0x737f85);
  const { x: sealX, z: sealZ, tint } = forecourtSeal;
  const paving = b.lib.materials.paving;
  const sealFinish =
    laterBend && paving instanceof MeshStandardMaterial ? forecourtPaving(paving) : "paving";
  b.box(laterBend ? tint : 0xc7caca, sealX, 0.05, sealZ, 12, 0.093, 12, 0, sealFinish);
  b.box(0xd1d3d1, 153.75, -0.05, -34, 11.5, 0.152, 21, 0, "plaza");
  // Soft contact marks supplement the shadow map where the ground changes
  // height by a few centimetres. Only place them on top of the actual paving.
  for (const s of [-1, 1]) {
    b.add("panel", 0xffffff, 159.25, 0.105, -34 + s * 9.83, 3.1, 0.005, 2.85, 0, "shadow");
    for (const offset of [4.93, 8.32])
      for (const x of [153.15, 156.85])
        b.add("panel", 0xffffff, x, 0.105, -34 + s * offset, 3.62, 0.005, 3.62, 0, "shadow");
    for (const offset of [5.24, 11.25])
      b.add("panel", 0xffffff, 83.66, 0.134, -34 + s * offset, 4.54, 0.005, 4.66, 0, "shadow");
  }
  b.add("panel", 0xffffff, 99, 0.132, -34, 8.51, 0.003, 10.64, 0, "shadow");
}

export function walls(b: Builder) {
  for (const side of [-1, 1]) {
    b.box(0xb7634b, 155, -0.01, -34 + side * 30, 0.55, 1.89, 23, 0, "brick");
    b.box(0xe6d5bf, 155, 1.88, -34 + side * 30, 0.76, 0.19, 23);
    for (let i = 0; i <= 5; i++)
      b.box(0xce9978, 155, 0, -34 + side * (19 + i * 4.4), 0.8, 2.34, 0.8, 0, "brick");
  }
  // The low wall follows the campus perimeter except across each gate.
  for (const [p, q] of perimeter) {
    if (isVerseSection(p, q)) continue;
    if (
      !originalPlan &&
      !beforeStand &&
      p[0] < -165 &&
      q[0] < -165 &&
      Math.abs(q[1] - p[1]) > 100
    ) {
      // The west elevation is visible through the setback below the
      // trees in T. Low plinth and open infill follow the same boundary.
      b.path(0xb29e85, p, q, 0.46, 0.37, 0.42, "stone");
      b.path(0xd7cec0, p, q, 0.49, 0.43, 0.077);
      for (const y of [0.51, 1.55, 1.72]) b.path(0x44575a, p, q, 0.067, y, 0.055);
      const n = Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / 2.76);
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        const x = p[0] + (q[0] - p[0]) * k,
          z = p[1] + (q[1] - p[1]) * k;
        b.box(0x676c68, x, 0.39, z, 0.123, 1.43, 0.125);
        if (i === n) break;
        const divisions = b.low ? 7 : 12;
        for (let j = 1; j < divisions; j++) {
          const r = (i + j / divisions) / n;
          b.box(
            0x455456,
            p[0] + (q[0] - p[0]) * r,
            0.434,
            p[1] + (q[1] - p[1]) * r,
            0.039,
            1.25,
            0.035,
          );
        }
      }
      continue;
    }
    if (beforeStand && p[0] < -90 && q[0] < -90 && Math.min(p[1], q[1]) > 9) {
      // Alternating brick piers and open iron bays behind the exercise
      // seats in the 2012 footage. Keep the same surveyed boundary.
      const dx = q[0] - p[0],
        dz = q[1] - p[1];
      const count = Math.ceil(Math.hypot(dx, dz) / 4.2),
        yaw = -Math.atan2(dz, dx);
      b.path(0x857d6b, p, q, 0.41, 0.26, 0.29, "stone");
      for (const y of [0.36, 1.56, 1.69]) b.path(0x353e3e, p, q, 0.062, y, 0.052);
      for (let i = 0; i < count; i++) {
        const x = p[0] + (dx * i) / count,
          z = p[1] + (dz * i) / count;
        b.box(0xaf674b, x, 0, z, 0.52, 2.09, 0.53, yaw, "brick");
        for (const y of [1.83, 2.08]) b.box(0xe2d4bb, x, y, z, 0.57, 0.063, 0.58, yaw);
        const n = b.low ? 11 : 21;
        for (let j = 1; j < n; j++) {
          b.box(
            0x373b3b,
            x + (dx * j) / (count * n),
            0.249,
            z + (dz * j) / (count * n),
            0.037,
            1.53,
            0.037,
            yaw,
          );
        }
      }
      continue;
    }
    // The later aerial shows a light wall with inset sheets between red
    // brick piers behind the four round beds and along the new south wing.
    if (laterBend && p[0] < -90 && q[0] < -90 && Math.min(p[1], q[1]) > 9) {
      const dx = q[0] - p[0],
        dz = q[1] - p[1];
      const yaw = -Math.atan2(dz, dx);
      const count = Math.round(Math.hypot(dx, dz) / 4.45);
      b.path(0xada49a, p, q, 0.51, 0.44, 0.54, "stone");
      b.path(0xefece4, p, q, 0.25, 1.77, 1.34);
      b.path(0xd5cbbb, p, q, 0.34, 1.87, 0.115);
      for (let i = 0; i <= count; i++) {
        if (i === count && q[0] > -170) continue;
        const x = p[0] + (dx * i) / count,
          z = p[1] + (dz * i) / count;
        b.box(0xc47560, x, -0.06, z, 0.52, 2.025, 0.58, yaw, "brick");
        b.box(0xd4c2aa, x, 1.965, z, 0.62, 0.07, 0.67, yaw, "stone");
      }
      continue;
    }
    b.path(0xbb8066, p, q, 0.5, 1.9, 2, "brick");
    b.path(0xe1d6c3, p, q, 0.68, 2, 0.15);
  }
}

// The alignment is from OSM. Texts are illustrative public-domain
// excerpts, not transcribed inscriptions. Share four surfaces across bays.
export function poetryWall(b: Builder) {
  const panels = [
    ["路漫漫其修远兮", "吾将上下而求索"],
    ["朝饮木兰之坠露兮", "夕餐秋菊之落英"],
    ["袅袅兮秋风", "洞庭波兮木叶下"],
    ["青山一道同云雨", "明月何曾是两乡"],
  ].map((lines) => verticalPanel(lines, "#e5d6b7", "#453d32", true));
  let n = 0;
  for (let i = 1; i < versePath.length; i++) {
    const [a, c] = versePath[i - 1]!,
      [x, z] = versePath[i]!;
    const length = Math.hypot(x - a, z - c);
    const f = facade(b, (x + a) / 2, (z + c) / 2, -Math.atan2(z - c, x - a));
    f("block", 0xbb8066, 0, -0.1, 0, length + 0.04, 2, 0.5, "brick");
    f("block", 0xe1d6c3, 0, 1.85, 0, length + 0.04, 0.15, 0.68);
    const count = Math.round(length / 4.4),
      w = length / count;
    for (let j = 0; j < count; j++) {
      const u = (j + 0.5) * w - length / 2;
      f("block", 0x8d6851, u, 0.453, 0.269, w - 0.55, 1.212, 0.102);
      f("block", 0xffffff, u, 0.51, 0.33, w - 0.66, 1.102, 0.046, panels[n++ % panels.length]!);
      f("block", 0xa1654e, u - w / 2, 0.02, 0, 0.508, 2.05, 0.647, "brick");
      f("coping", 0xe5d1af, u - w / 2, 2.07, 0, 0.7, 0.123, 0.777, "stone");
    }
    f("block", 0x948576, 0, 0.082, 0.12, length, 0.302, 0.482, "stone");
  }
  poetryWallVerge(b);
}

export function avenue(b: Builder) {
  aroundField(-800, -800, 800, 800, (x, z, w, d) =>
    b.box(0x9aaf72, x, -1.02, z, w, 1, d, 0, "grass"),
  );
  b.box(0xd1d3d1, 163.25, -0.05, -34, 7.5, 0.152, 21, 0, "plaza");
  b.box(0x787776, 178.5, -0.04, 0, 26, 0.12, 576, 0, "asphalt");
  const sidewalkX = 162;
  const sidewalkWidth = 7.4;
  const sidewalk = (start: number, end: number) =>
    b.box(
      0xbfc1c0,
      sidewalkX,
      -0.04,
      (start + end) / 2,
      sidewalkWidth,
      0.14,
      end - start,
      0,
      "path",
    );
  sidewalk(-280, -44.5);
  if (laterBend) {
    // At the dormitory junction the straight temporary sidewalk enters the
    // campus verge. Leave the surveyed branch and its planting strip exposed.
    const vergeStart = versePath.at(-2)![1];
    const branchSouth = line(470178201)[0]![1] + pathWidth("residential") / 2;
    // The southwest spur's east shoulder clears the sidewalk a little farther south.
    const [start, end] = line(dormParkingWay);
    const [x, z] = start!;
    const dx = end![0] - x;
    const dz = end![1] - z;
    const halfWidth = pathWidth("service") / 2;
    const length = Math.hypot(dx, dz);
    const edgeX = x + (dz / length) * halfWidth;
    const edgeZ = z - (dx / length) * halfWidth;
    const sidewalkWest = sidewalkX - sidewalkWidth / 2;
    const parkingSouth = edgeZ + ((edgeX - sidewalkWest) * dz) / -dx;
    sidewalk(-23.5, vergeStart);
    sidewalk(Math.max(branchSouth, parkingSouth), 280);
  } else sidewalk(-23.5, 280);
  for (const a of [-1, 1]) {
    for (const [left, right] of [
      [-280, -42.1],
      [-25.9, 280],
    ] as const)
      b.box(0xefc169, 178.5 + a * 0.18, 0.083, (left + right) / 2, 0.16, 0.008, right - left);
    for (let i = -20; i <= 20; i++)
      if (i !== -4 && i !== -3) b.box(0xefeee6, 178.5 + a * 5.5, 0.082, 10 * i, 0.166, 0.008, 4.3);
  }
  const mark: Parameters<typeof boxJunction>[0] = (x, y, z, w, h, d, yaw, tint) =>
    b.box(tint, x, y, z, w, h, d, yaw);
  if (laterBend) {
    eastGateHatching(mark);
    eastStreetPosts((x, y, z, d, h, tint) => b.add("column", tint, x, y, z, d, h, d));
  } else boxJunction(mark, 178.5, gateZ, 0, 11.52, 8);
  for (let i = -5; i <= 5; i++) b.box(0xe2dfd7, 178.5 + i * 1.05, 0.084, zebraZ, 0.63, 0.009, 6);
}

// 048. 俯25 shows short rows of cars between the gym and the diagonal
// walkway. Preserve the two existing trees in cut-outs. The markings and
// pitch are estimates, with no permanent obstruction across the walk.
function gymParking(b: Builder) {
  if (revisedGround) renderGymParkingApron(b);
  const north = 62.55,
    south = 68.33;
  const paving = (left: number, right: number, top: number, base: number) => {
    b.box(
      gymParkingTint,
      (left + right) / 2,
      -0.012,
      (top + base) / 2,
      right - left,
      0.098,
      base - top,
      0,
      "asphalt",
    );
  };
  // Aisle to the campus road, clear of the footway along the outer wall.
  // The western tip tapers between the long hall and the mapped path.
  // Keep the branch roadway below the path's surface at their junction.
  paving(-46.5, -13.76, south, 72.43);
  paving(-51.4, -46.5, south, 69.54);
  paving(-58.6, -53.81, north, 66.66);
  paving(-63.3, -58.6, north, 64.72);
  // Two groups of short parallel bays on the inside of the footpath.
  const route = line(470178228);
  const [a, c] = [route.at(-2)!, route.at(-1)!];
  const yaw = -Math.atan2(c[1] - a[1], c[0] - a[0]);
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  const parallel = (u: number, v: number): Point => [
    a[0] + u * cos + v * sin,
    a[1] - u * sin + v * cos,
  ];
  const f = facade(b, ...a, yaw);
  for (const [start, count] of [
    [39.6, 2],
    [51.55, 3],
  ] as const) {
    const stop = start + count * 5.76;
    b.path(
      gymParkingTint,
      parallel(start, -2.84),
      parallel(stop, -2.84),
      2.55,
      0.077,
      0.09,
      "asphalt",
    );
    for (let i = 0; i <= count; i++)
      f("block", 0xe3e2d3, start + 5.76 * i, 0.077, -2.83, 0.087, 0.011, 2.39);
    f("block", 0xe3e2d3, (stop + start) / 2, 0.077, -1.66, stop - start, 0.011, 0.074);
  }
  for (const [left, right, bays] of [
    [-53.81, -34.41, 8],
    [-32.4, -27.41, 2],
    [-25.3, -13.15, 5],
  ] as const) {
    paving(left, right, north, south);
    for (let i = 0; i <= bays; i++) {
      const x = left + 0.08 + (i * (right - left - 0.16)) / bays;
      b.box(0xe5e0cc, x, 0.086, 65.49, 0.112, 0.012, 4.96);
    }
    b.box(0xe9e3cd, (left + right) / 2, 0.086, 62.97, right - left - 0.09, 0.006, 0.081);
  }
  for (const { west, east, north: bedNorth, south: bedSouth } of gymParkingBeds) {
    const x = (west + east) / 2;
    const z = (bedNorth + bedSouth) / 2;
    const width = east - west;
    const depth = bedSouth - bedNorth;
    paving(west, east, north, bedNorth);
    paving(west, east, bedSouth, south);
    b.box(0x696c51, x, -0.015, z, width, 0.046, depth, 0, "grass");
    for (const border of [bedNorth + 0.02, bedSouth - 0.02])
      b.box(0xccc5b9, x, 0.015, border, width, 0.086, 0.084, 0, "path");
    for (const border of [west + 0.043, east - 0.043])
      b.box(0xccc5b9, border, 0.011, z, 0.086, 0.091, depth - 0.09, 0, "path");
  }
  paving(-13.15, -10.84, north, south);
  paving(-13.76, -10.84, south, 70.53);
}
