import { BoxGeometry, Matrix4 } from "three";
import {
  base,
  floorID,
  frame,
  ivory,
  level,
  north,
  pitch,
  plaza,
  stone,
  trim,
  type Site,
} from "./frame";
import { artsBox } from "./finish";
import { exposedPlan, northApron } from "./terrace-plan";
import { flight } from "./stairs";

// Reverse view a1-17. Only the low threshold and the repeated inclined
// profiles are visible. The grade, four returns and openings are estimates.
function threshold(s: Site) {
  s.at(north, "417 A楼");
  const { low, width, x, front, end, run, slope, drop } = northApron;
  s.slab(-11.2, -0.14, end, front + 0.015, low, 2, stone);
  s.at(frame(north, x, front, Math.PI));
  const steps = s.floor.flight(s.c, 0, 0, width, 0.36, 3, base + plaza, 0.14, 2);
  steps.hint = "A 楼北口 · 桥下小阶";
  for (let i = 0; i < 3; i++) {
    const z = -i * 0.36,
      y = low + (i + 1) * 0.14;
    s.box(0, z - 0.18, width, 0.36, low - 0.26, y, stone);
    s.box(0, z - 0.018, width, 0.038, y - 0.031, y + 0.001, trim);
  }
  s.at(north);
  s.c.box(x, slope.y, slope.z, width, slope.depth, slope.length, stone, 0, 0, slope.tilt);
  s.floor.slope(s.c, x, end, width, run, base + low, -drop, 2);
  s.zone(-11.2, -0.14, end, front, low, "A 楼北口 · 斜桥下", undefined, true);
  s.floor.room(s.c, -11.2, -0.14, end - run, end, low + drop / 2, "院地缓坡 · 往 F 楼", {
    gradient: -drop / run,
    openAir: true,
  });
  for (const u of [-11.31, -0.03]) {
    s.wall(u, -20.64, 0.22, 6.29, low - 0.21, plaza + 0.32, "#af9981");
    s.box(u, -20.64, 0.22, 6.29, plaza + 0.32, plaza + 0.39, trim);
  }
}

const { left, right, length, outer } = exposedPlan;
const mid = (left + right) / 2;
const inner = 0.12,
  wall = 0.145,
  rise = pitch / 2;
const back = -36 + length;
// Shear a unit wall instead of rotating one. The two vertical ends then
// coincide exactly with the landing planes at every level.
function incline(h: number) {
  const shape = new BoxGeometry(1, h, length).applyMatrix4(
    new Matrix4().makeShear(0, 0, 0, 0, 0, -rise / length),
  );
  shape.userData.finish = artsBox.userData.finish;
  return shape;
}
const cheek = incline(1.286),
  coping = incline(0.055),
  soffit = incline(0.215);
function outdoorFlight(
  s: Site,
  centre: number,
  start: number,
  height: number,
  i: number,
  returning: boolean,
) {
  s.at(frame(north, centre, start, returning ? 0 : Math.PI));
  const width = (right - left - inner) / 2;
  flight(s, 0, 0, width, height, rise, floorID(i), 10, length / 10, -1, wall);
  const x = width / 2 - wall / 2;
  // The solid white fascia sits on the outside of both flights. Its toe
  // and cap share a slope, continuing to the end of the landing.
  s.c.add(cheek, x, height + rise / 2 + 0.407, -length / 2, wall, 1, 1, ivory);
  s.c.add(coping, x, height + rise / 2 + 1.0775, -length / 2, wall, 1, 1, trim);
  // One sloping soffit, even when seen from the floor below.
  s.c.add(soffit, 0, height + rise * 0.5 - 0.117, -length / 2, width - 0.016, 1, 1, trim);
  for (let k = 0; k < 10; k++) {
    const y = height + (rise * (k + 0.5)) / 10;
    s.block(x, (-length * (k + 0.5)) / 10, wall, length / 10, y - 0.26, y + 1.13);
  }
}

function exposed(s: Site) {
  s.at(north, "420 F楼");
  const start = level(1);
  s.wall(mid, (-36 + back) / 2, inner, length, plaza - 0.08, level(5) + 0.99, "#c3afa0");
  const centre = (right - mid + inner / 2) * 0.5;
  // Keep the court below passable. The stair supports stay away from the
  // A–F diagonal, whose only crossing overhead is the enclosed bridge.
  for (const x of [left + 0.16, right - 0.16])
    s.wall(x, outer - 0.18, 0.32, 0.36, plaza - 0.02, start + rise - 0.18);
  for (let i = 1; i < 5; i++) {
    const y = level(i),
      f = floorID(i),
      half = y + rise;
    outdoorFlight(s, mid - centre, -36, y, i, false);
    outdoorFlight(s, mid + centre, back, half, i, true);
    s.at(north);
    s.slab(left, right, back, outer, half, f, stone, 0.226);
    s.zone(left, right, back, outer, half, "F 楼东侧 · 露天梯转台", undefined, true);
    for (const x of [left + wall / 2, right - wall / 2]) {
      if (i === 1 && x > mid) continue;
      s.wall(x, (outer + back) / 2, wall, outer - back, half - 0.226, half + 1.05);
      s.box(x, (outer + back) / 2, wall, outer - back, half + 1.05, half + 1.105, trim);
    }
    s.wall(mid, outer - wall / 2, right - left, wall, half - 0.226, half + 1.05);
    s.box(mid, outer - wall / 2, right - left, wall, half + 1.05, half + 1.105, trim);
  }
  const half = start + rise;
  s.slab(right, -9.62, back, outer, half, 3, stone, 0.226);
  s.zone(right, -9.62, back, outer, half, "石台 · F 楼东侧外梯", undefined, true);
  for (const z of [back + wall / 2, outer - wall / 2]) s.rail(right, -9.63, z, half, 0.42);
}
export function bridgeStairs(s: Site) {
  threshold(s);
  exposed(s);
}
