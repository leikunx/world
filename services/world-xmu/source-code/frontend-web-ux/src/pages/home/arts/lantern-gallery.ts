import { ridge } from "../campus";
import { canopy } from "../plants";
import { frame, ivory, north, type Site } from "./frame";
import { courtTop } from "./terrace-plan";

type Point = { x: number; z: number };
const floor = courtTop.y;
const eave = floor + 3.08;
const paint = "#ebe9e0";
const gold = "#d5a052";
const glass = "#869b9d";

function mix(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
}

function distance(a: Point, b: Point) {
  return Math.hypot(b.x - a.x, b.z - a.z);
}

// Round the survey's short straight edges inside the existing terrace.
function roundedEdge() {
  const outline = courtTop.outline.slice(3, 8);
  const points: Point[] = [outline[0]!];
  for (let i = 1; i < outline.length - 1; i++) {
    const corner = outline[i]!;
    const left = outline[i - 1]!,
      right = outline[i + 1]!;
    const a = mix(corner, left, 0.43 / distance(corner, left));
    const b = mix(corner, right, 0.43 / distance(corner, right));
    points.push(a);
    for (const t of [1 / 3, 2 / 3]) {
      points.push(mix(mix(a, corner, t), mix(corner, b, t), t));
    }
    points.push(b);
  }
  points.push(outline.at(-1)!);
  return points;
}

function spans() {
  const points = roundedEdge();
  let start = 0;
  return points.slice(1).map((b, i) => {
    const a = points[i]!;
    const length = distance(a, b);
    const at = { ...a, yaw: Math.atan2(a.z - b.z, b.x - a.x) };
    const span = { length, at, start };
    start += length;
    return span;
  });
}

function lantern(s: Site, x: number, z: number, color: string) {
  const y = eave - 0.345;
  s.column(x, z, 0.009, y + 0.16, eave - 0.034, "#666258", false);
  s.c.add(ridge, x, y, z, 0.224, 0.157, 0.224, color);
  s.column(x, z, 0.078, y + 0.137, y + 0.162, gold, false);
  s.column(x, z, 0.061, y - 0.17, y - 0.142, "#bf8a3a", false);
  s.column(x, z, 0.017, y - 0.263, y - 0.17, gold, false);
  s.column(x, z, 0.026, y - 0.294, y - 0.244, "#e3b253", false);

  // Four paper ribs follow the rounded profile with short brass arcs.
  const axes = s.axes;
  const angles = [-1.17, -0.585, 0, 0.585, 1.17];
  for (let i = 0; i < 4; i++) {
    s.at(frame(axes, x, z, 0.19 + (i * Math.PI) / 2));
    for (let j = 1; j < angles.length; j++) {
      const a = angles[j - 1]!,
        b = angles[j]!;
      const z0 = 0.234 * Math.cos(a),
        z1 = 0.234 * Math.cos(b);
      const y0 = 0.162 * Math.sin(a),
        y1 = 0.162 * Math.sin(b);
      s.c.box(
        0,
        y + (y0 + y1) / 2,
        (z0 + z1) / 2,
        0.007,
        Math.hypot(y1 - y0, z1 - z0),
        0.008,
        gold,
        0,
        0,
        Math.atan2(z1 - z0, y1 - y0),
      );
    }
  }
  s.at(axes);
}

function planter(s: Site, x: number, flowering: boolean) {
  const z = -0.715;
  s.wall(x, z, 0.51, 0.47, floor, floor + 0.305, "#825344");
  s.box(x, z, 0.594, 0.535, floor + 0.273, floor + 0.36, "#a66d51");
  s.box(x, z, 0.497, 0.444, floor + 0.36, floor + 0.374, "#69513c");
  s.c.box(x, floor + 0.52, z, 0.04, 0.308, 0.058, "#755744", 0, -0.175);
  if (s.c.scene.userData.artSection) return;
  for (const [dx, dz, h, tone] of [
    [-0.21, -0.083, 0.65, "#587946"],
    [0.04, 0.02, 0.763, "#718c51"],
    [0.235, 0.082, 0.648, "#41673f"],
  ] as const) {
    s.c.add(canopy, x + dx, floor + h, z + dz, 0.51, 0.4, 0.46, tone, dx * 6);
  }
  if (flowering) {
    s.c.add(canopy, x + 0.11, floor + 0.813, z - 0.12, 0.247, 0.152, 0.273, "#ae4760");
    s.c.add(canopy, x - 0.153, floor + 0.733, z + 0.19, 0.206, 0.154, 0.223, "#ad5260", 1.18);
  }
}

export function lanternGallery(s: Site) {
  const previous = s.axes;
  s.at(north, "414 广场");
  const bays = spans();
  const last = bays.at(-1)!;
  const length = last.start + last.length;
  for (const bay of bays) {
    s.at(frame(bay.at, bay.length / 2, 0));
    s.wall(0, 0.014, bay.length + 0.044, 0.228, floor - 0.302, floor + 0.906, ivory);
    s.box(0, 0.014, bay.length + 0.051, 0.272, floor + 0.906, floor + 0.955, paint);
  }

  // A slim white frame and recessed rain panels stop shy of the two ends.
  // The rest of the terrace stays open toward the A building and stair.
  for (const bay of bays) {
    const from = Math.max(bay.start, 0.39);
    const until = Math.min(bay.start + bay.length, length - 0.42);
    if (until <= from + 0.045) continue;
    const span = until - from;
    s.at(frame(bay.at, (from + until) / 2 - bay.start, 0));
    s.box(0, -0.4, span + 0.024, 0.084, eave - 0.068, eave + 0.045, ivory);
    s.box(0, -2.16, span + 0.043, 0.092, eave + 0.099, eave + 0.211, paint);
    const panes = Math.ceil(span / 0.815);
    const pitch = span / panes;
    for (let i = 0; i < panes; i++) {
      const x = pitch * (i + 0.5) - span / 2;
      s.c.box(x, eave + 0.096, -1.278, pitch - 0.038, 0.033, 1.755, glass, 0, 0, 0.093);
      s.c.box(x - pitch / 2, eave + 0.09, -1.278, 0.055, 0.081, 1.792, ivory, 0, 0, 0.093);
    }
    s.zone(-span / 2, span / 2, -2.72, -0.22, floor, "石刻广场 · 灯笼廊", undefined, true);
  }

  const station = (d: number) => {
    const bay = bays.find((p) => d <= p.start + p.length) ?? last;
    s.at(frame(bay.at, d - bay.start, 0));
  };
  const endMargin = 1.05;
  const lanternPitch = (length - 2 * endMargin) / 8;
  for (const d of [
    0.51,
    ...[1.5, 3.5, 5.5, 7.5].map((i) => endMargin + i * lanternPitch),
    length - 0.51,
  ]) {
    station(d);
    s.column(0, -0.51, 0.164, floor, eave - 0.027, ivory);
    s.column(0, -0.51, 0.193, floor, floor + 0.107, "#d1ccbe", false);
    s.column(0, -0.51, 0.188, eave - 0.144, eave + 0.009, paint, false);
    s.c.box(0, eave - 0.006, -0.748, 0.08, 0.083, 0.59, paint, 0, 0, 0.116);
  }
  for (let i = 0; i < 9; i++) {
    station(endMargin + i * lanternPitch);
    lantern(s, 0, -0.408, i % 3 === 1 ? "#c33539" : "#bb2e2b");
  }
  for (const d of [2.26, 7.72, 11.25]) {
    station(d);
    planter(s, 0, d !== 11.25);
  }
  s.at(previous);
}
