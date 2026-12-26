import { artsPost } from "./finish";
import { wings, type Wing } from "./axes";
export { wings } from "./axes";
import {
  Site,
  frame,
  north,
  level,
  pitch,
  floorID,
  trim,
  steel,
  ivory,
  stone,
  tile,
  type Frame,
} from "./frame";
import { staircase, stairsAtTop, stairRoofCeiling, type StairSideWalls } from "./stairs";

export type Use = "studio" | "paint" | "oil" | "meeting" | "piano" | "drawing" | "seminar" | "lab";
export type Room = {
  axes: Frame;
  id: string;
  use: Use;
  w: number;
  d: number;
  y: number;
};
export type Furnish = (room: Room) => void;
const id = (s: string, i: number, b: number) => s + (100 * (i + 1) + b);
const names: Record<Use, string> = {
  studio: "综合材料工作室",
  paint: "漆画教室",
  oil: "油画画室",
  meeting: "会议室",
  piano: "琴房",
  drawing: "素描教室",
  seminar: "教室",
  lab: "设计工作室",
};
function programme(s: string, i: number, j: number): [string, Use] {
  if (s === "A" && i === 3 && j === 3) return ["A411", "meeting"];
  if (s === "F" && i === 2 && j === 3) return ["F303", "paint"];
  const use =
    s === "C" || s === "D"
      ? "piano"
      : s === "E" && i === 5
        ? "oil"
        : s === "A"
          ? i === 2 && j === 1
            ? "meeting"
            : "seminar"
          : s === "F" && i === 2 && j === 1
            ? "lab"
            : (["studio", "drawing", "lab"] as const)[(i + j) % 3]!;
  return [id(s, i, j), use];
}
const corridor = 3.16;
const halfPartition = 0.089;
const roofSlabDepth = 0.22;

function stairWalls(w: Wing, j: number): StairSideWalls {
  const a = w.bays[j]!,
    b = w.bays[j + 1]!;
  return {
    left: j === 0 ? [a, a + 0.19] : [a - halfPartition, a + halfPartition],
    right:
      j + 2 === w.bays.length
        ? [b - (w.letter === "E" ? 0.19 : 0.166), b]
        : [b - halfPartition, b + halfPartition],
  };
}

function wallRun(
  s: Site,
  l: number,
  r: number,
  back: number,
  front: number,
  low: number,
  high: number,
) {
  s.wall((l + r) / 2, (back + front) / 2, r - l, front - back, low, high);
}

function stairEnclosures(s: Site, w: Wing) {
  s.at(w.at, w.section);
  for (const j of w.stairs) {
    const { left, right } = stairWalls(w, j);
    const top = level(w.n) + (w.climb === j ? stairRoofCeiling : -roofSlabDepth);
    // The room slabs end at the partition axis, so they leave part of the
    // stair-side face exposed at each landing. Use one solid to the ceiling.
    wallRun(s, ...left, -w.depth, j === 0 ? 0 : -corridor, level(0) - 0.11, top);
    wallRun(s, ...right, -w.depth, -corridor, level(0) - 0.11, top);
  }
}

function rooms(s: Site, w: Wing, i: number, furnish: Furnish) {
  const y = level(i),
    f = floorID(i),
    high = y + pitch,
    back = -w.depth,
    l = w.bays[0]!,
    r = w.bays.at(-1)!;
  const end = i === w.n - 1,
    cap = high - 0.2;
  s.at(w.at, w.section);
  // A landing spans the entire teaching wing. The two half flights in each
  // staircase occupy openings on its room side, even at the last storey.
  s.slab(l, r, -corridor, 0, y, f, tile);
  const outside =
    w.letter === "D"
      ? "内院"
      : w.letter === "C"
        ? "D 楼转廊"
        : w.letter === "F"
          ? "E 楼画室"
          : w.letter === "E"
            ? "观海楼梯"
            : "艺术广场";
  s.zone(
    l,
    r,
    -corridor,
    0,
    y,
    w.letter + " 楼外廊 · " + (i + 1) + " 楼  /  " + outside,
    undefined,
    true,
  );
  // End walls and doorways separating different wings.
  if (w.letter === "A") {
    // A recessed west gallery. From the court the horizontal bands continue
    // round the corner. The glass line behind them protects the passage.
    const endFrame = frame(w.at, l + 0.104, 0, -Math.PI / 2);
    s.at(endFrame);
    s.windows(back, 0, 0, y, high, 6, true);
    for (let k = 0; k < 4; k++) {
      const x = back + ((k + 0.5) * w.depth) / 4;
      s.box(x, 0.37, w.depth / 4 - 0.08, 0.23, y, y + 0.89, ivory);
      s.box(x, 0.373, w.depth / 4 - 0.034, 0.279, y + 0.87, y + 0.95, trim);
      s.box(x, 0.36, w.depth / 4, 0.16, high - 0.43, high, ivory);
      for (const u of [-0.063, 0.063])
        s.box(x - w.depth / 8 + u, 0.46, 0.069, 0.139, y, high, trim);
      s.box(x, 0.14, w.depth / 4 - 0.05, 0.047, high - 0.75, high - 0.7, steel);
    }
    s.box(back / 2, 0.22, -back + 0.3, 0.71, high - 0.2, high + 0.041, trim);
    s.at(w.at);
  } else if (w.letter === "D") wallRun(s, l, l + 0.19, back, 0, y, cap);
  if (w.letter === "D") wallRun(s, r - 0.19, r, back, 0, y, cap);
  if (w.letter === "E" && i >= 4) wallRun(s, r - 0.19, r, -corridor, 0, y, high);

  let number = 0;
  for (let j = 0; j < w.bays.length - 1; j++) {
    const a = w.bays[j]!,
      b = w.bays[j + 1]!,
      cx = (a + b) / 2;
    const stair = w.stairs.includes(j);
    const crossing = w.through?.includes(j);
    if (j && !stair && !w.stairs.includes(j - 1))
      wallRun(s, a - halfPartition, a + halfPartition, back, -corridor, y, cap);
    if (j === 0 && (w.letter === "E" || w.letter === "C"))
      wallRun(s, a, a + halfPartition, back, -corridor, y, cap);
    if (stair) {
      const {
        left: [, insideLeft],
        right: [insideRight],
      } = stairWalls(w, j);
      const roofExit = w.climb === j;
      const continues = !end || roofExit;
      const ceiling = continues ? high : high - roofSlabDepth;
      s.windows(insideLeft, insideRight, back, y, ceiling, 3);
      if (continues) {
        staircase(
          s,
          insideLeft,
          insideRight,
          back,
          -corridor,
          y,
          high,
          f,
          w.letter + " 楼  " + (i + 1) + "F  ↑ " + (end ? "天台" : i + 2 + "F"),
          i === 0 ? level(roofExit ? w.n : w.n - 1) + 0.88 : false,
        );
      } else {
        // This level receives the return flight, but does not continue up.
        s.span(insideLeft, insideRight, -corridor, y, ceiling, [[(a + 3 * b) / 4, 1.86]]);
        s.rail(a, cx, -corridor + 0.12, y, 0.43);
      }
      s.label(
        w.letter + " · " + (i + 1) + "F",
        cx,
        -corridor + 0.083,
        y + 2.94,
        1.53,
        0.368,
        0,
        "#304d50",
        "#fcf2da",
      );
      continue;
    }
    s.slab(a, b, back, -corridor, y, f, tile);
    const bridge = crossing && j === 0 && i !== 2;
    if (!crossing || (!bridge && j === 0))
      s.windows(a, b, back, y, high, Math.max(2, Math.round((b - a) / 1.56)));
    if (crossing) {
      s.zone(
        a,
        b,
        back,
        -corridor,
        y,
        j
          ? "A 楼 • B 楼内院入口"
          : [
              "A 楼 · 从桥下走到 F 楼",
              "A 楼 · 石刻广场与外梯",
              "A 楼 · 内院窗",
              "A 楼 · 题名斜桥往 F 楼",
            ][i]!,
      );
      if (bridge) s.span(a, b, back, y, cap, [[cx, 5.28]]);
      continue;
    }
    const [code, use] = programme(w.letter, i, ++number);
    const opening = use === "piano" ? 1.39 : 1.88;
    const door = cx;
    s.span(a, b, -corridor, y, cap, [[door, opening]], "#f2efe6");
    for (const side of [-1, 1]) {
      const width = (b - a - opening) / 2 - 0.12;
      s.box(
        cx + side * (opening / 2 + width / 2 + 0.055),
        -corridor + 0.108,
        width,
        0.027,
        y,
        y + 0.87,
        "#d0bea5",
      );
    }
    s.label(
      code + "  " + names[use],
      door,
      -corridor + 0.145,
      y + 2.994,
      Math.min(b - a - 0.2, 2.555),
      0.46,
      0,
      "#275355",
      "#fff9e8",
    );
    s.zone(a, b, back, -corridor, y, code + " · " + names[use], code);
    furnish({
      axes: frame(w.at, cx, -corridor),
      id: code,
      use,
      w: b - a,
      d: w.depth - corridor,
      y,
    });
    s.at(w.at);
  }
  if (w.letter !== "D" && !w.stairs.includes(w.bays.length - 2))
    wallRun(s, r - 0.166, r, back, -corridor, y, cap);
  // Long openings in the balustrade are real connections, including both
  // ends of the old bridge. Numbered floor indices here start at zero.
  let openings: [number, number][] = [];
  switch (w.letter) {
    case "A":
      if (!i)
        openings = [
          [-5.8, -1],
          [1, 6],
          [14, 19],
        ];
      if (i === 1) openings = [[-5.8, -1]];
      if (i === 3) openings = [[-2.75, 0.7]];
      break;
    case "F":
      if (i === 0 || i === 3) openings = [[-26.2, -20.8]];
      if (i >= 1 && i <= 4) openings.push([-15.47, -14]);
      break;
    case "E":
      if (i > 0) openings.push([i === 5 ? -13.6 : -14, i === 1 ? -13.6 : -11.73]);
      if (i === 3) openings.push([15.1, 18.97]);
      if (i === 5) openings.push([-10, 12.5]);
      break;
    case "C":
      openings = [[39.87, 43]];
      break;
    case "D":
      openings = [
        [7.85, 11],
        [37.84, 41],
      ];
      break;
  }
  for (const edge of w.bays) {
    if (openings.some(([a, b]) => edge >= a - 0.2 && edge <= b + 0.2)) continue;
    s.wall(edge, -0.154, 0.328, 0.31, y, high, ivory);
  }
  let cursor = l;
  for (const [a, b] of [...openings, [r, r] as [number, number]]) {
    s.rail(cursor, a, -0.114, y, 0.802);
    cursor = b;
  }
  s.box((l + r) / 2, -0.046, r - l + 0.18, 0.39, high - 0.46, high - 0.04, ivory);
  s.box((l + r) / 2, -0.059, r - l + 0.24, 0.49, high - 0.024, high + 0.034, trim);
  if (!i) {
    // Retain the exposed plinth against the hillside without filling upper floors.
    s.wall((l + r) / 2, back / 2, r - l, -back, -0.5, y - 0.11, "#b6b3a8");
  }
}
// The high-wall roof in 428 has a pale fixed ladder and a pipe running
// just above the parapet foot. Keep the fittings close to the inner face.
// Their sizes, spacing and the brackets under the pipe are estimates.
function parapet(s: Site, l: number, r: number, a: number, b: number, d: number, y: number) {
  for (const [from, to, z] of [
    [l, a, -d + 0.104],
    [b, r, -d + 0.104],
    [l, r, -0.104],
  ] as const) {
    const mid = (from + to) / 2,
      length = to - from,
      inward = z < -1 ? 1 : -1;
    s.wall(mid, z, length, 0.209, y, y + 1.72, "#d3d3c9");
    s.box(mid, z, length, 0.246, y + 1.72, y + 1.78, "#dfdfd4");
    s.box(mid, z + inward * 0.104, length, 0.073, y, y + 0.275, "#bbb9a9");
    const pipe = z + inward * 0.196;
    s.c.add(artsPost, mid, y + 0.119, pipe, 0.049, length, 0.049, "#a6a89f", 0, Math.PI / 2);
    const n = Math.ceil(length / 3.15);
    for (let k = 0; k < n; k++) {
      s.box(from + (length * (k + 0.5)) / n, pipe, 0.114, 0.114, y, y + 0.086, "#cecbc0");
    }
  }
  for (const x of [l + 0.104, r - 0.104]) {
    const top = y + (x < 10 ? 1.16 : 1.485);
    s.wall(x, -d / 2, 0.208, d, y, top, "#deded5");
    s.box(x, -d / 2, 0.237, d, top, top + 0.044, "#dfdfd4");
  }
}

function roofLadder(s: Site, left: number, y: number) {
  const steel = "#969992",
    x = left + 0.68,
    z = -corridor + 0.633;
  for (const side of [-1, 1]) {
    const u = x + side * 0.271;
    s.column(u, z, 0.022, y + 0.192, y + 3.64, steel, false);
    for (const h of [0.304, 1.47, 2.687, 3.08]) {
      const deep = h > 3 ? 0.553 : 0.012;
      s.box(u, -corridor + (0.633 + deep) / 2, 0.051, 0.67 - deep, y + h, y + h + 0.039, steel);
    }
    s.box(u, z - 0.32, 0.045, 0.68, y + 3.594, y + 3.64, steel);
    s.column(u, z - 0.63, 0.022, y + 3.124, y + 3.623, steel, false);
  }
  for (let k = 0; k < 11; k++) {
    s.c.add(artsPost, x, y + 0.239 + k * 0.284, z, 0.018, 0.546, 0.018, steel, 0, Math.PI / 2);
  }
}

function roof(s: Site, w: Wing) {
  const y = level(w.n),
    l = w.bays[0]!,
    r = w.bays.at(-1)!,
    d = w.depth;
  s.at(w.at, w.section);
  if (w.climb === undefined) {
    s.roof(l - 0.17, r + 0.17, -d - 0.17, 0.22, y, "#ab7062");
    for (const edge of [-d + 0.06, -0.06]) s.box((l + r) / 2, edge, r - l, 0.12, y, y + 0.39, trim);
    for (const edge of [l + 0.06, r - 0.06]) s.box(edge, -d / 2, 0.12, d, y, y + 0.39, trim);
    return;
  }
  const isE = w.letter === "E",
    f = floorID(w.n),
    a = w.bays[w.climb]!,
    b = w.bays[w.climb + 1]!;
  const sides = stairWalls(w, w.climb);
  const outsideLeft = sides.left[0],
    outsideRight = sides.right[1];
  s.at(w.at, isE ? "430 E屋顶" : "428 D天台");
  // A narrow upper deck on E reached directly from the stair. Preserve a
  // non-walkable lower roof to the west rather than enlarging the viewpoint.
  const left = isE ? 10 : l;
  const roofTone = isE ? stone : "#696b62";
  s.slab(left, r, -corridor, 0, y, f, roofTone, 0.23, true);
  s.slab(left, a, -d, -corridor, y, f, roofTone, 0.23, true);
  if (b < r) s.slab(b, r, -d, -corridor, y, f, roofTone, 0.23, true);
  if (isE) {
    s.roof(l, left, -d, 0, y - 0.1, "#ab7062");
    s.rail(left, r, -0.08, y, 0.61);
    s.vertical(left + 0.08, -d, 0, y, 0.57);
    s.vertical(r - 0.08, -corridor, 0, y, 0.57);
    s.rail(left, outsideLeft, -d + 0.08, y, 0.61);
  } else {
    // D's local -X looks to the hill and +X towards the sea. The wall
    // hides the horizon close up. The lower return permits a limited view.
    parapet(s, l, r, outsideLeft, outsideRight, d, y);
  }
  stairsAtTop(s, a, b, -d, -corridor, y, sides);
  s.zone(
    left,
    r,
    -d,
    0,
    y,
    isE ? "E 楼 · 上层小天台   南面看海 / 西侧落日" : "D 楼 · 高墙天台   回望后山",
    undefined,
    true,
  );
  if (!isE) roofLadder(s, a, y);
}
function terrace(s: Site) {
  const y = level(5);
  s.at(frame(north, 0, -36), "429 E平台");
  s.slab(-11.5, 13, 0, 5.33, y, floorID(5), "#b9b4a6", 0.27, true);
  s.zone(-11.5, 13, 0, 5.33, y, "E 楼 · 油画画室外平台   南望大海", undefined, true);
  s.rail(-11.5, 13, 5.22, y, 0.565);
  for (const x of [-11.4, 12.9]) {
    s.vertical(x, 0, 5.22, y, 0.56);
    s.wall(x, 2.6, 0.28, 5.26, y - 0.91, y, ivory);
  }
  for (const x of [-10.7, -5.1, 4.5, 12.41]) {
    s.box(x, 0.19, 0.32, 0.58, level(0), y, ivory);
    // Corbels below the projecting platform. Keep the lower approach clear.
    s.c.box(x, y - 1.41, 2.24, 0.31, 0.51, 5.21, trim, 0, 0, -0.44);
  }
}
export function* school(s: Site, furnish: Furnish) {
  for (const w of wings) {
    stairEnclosures(s, w);
    for (let i = 0; i < w.n; i++) {
      rooms(s, w, i, furnish);
      yield;
    }
    roof(s, w);
  }
  terrace(s);
}
