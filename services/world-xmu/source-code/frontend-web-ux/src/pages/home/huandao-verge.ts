import { type Campus, post, round } from "./campus";
import { type Pair, type Outline } from "./geography";
import { GradedPaving } from "./graded-paving";
import { huandaoWest, huandaoEast, road, terrainHeight } from "./relief";
import { canopy, flowers } from "./plants";
import { deckCuts } from "./road-surfaces";
import { crossesRoad } from "./paving";

// Looking east from the footbridge, the apparently straight median runs
// between *two* independent ways. The centre separation changes on the bend.
// Use their combined breakpoints to keep stripes out of the planting strip.
const lanes = [road(huandaoWest).slice().reverse(), road(huandaoEast)];
function point(line: Outline, x: number) {
  const i = line.findIndex(([u]) => u >= x);
  if (i >= 0 && line[i]![0] === x) return line[i]![1];
  if (i <= 0) throw new RangeError("Outside Huandao carriageway at " + x);
  const [a, b] = line[i - 1]!,
    [u, v] = line[i]!;
  return b + ((v - b) * (x - a)) / (u - a);
}

export function divider() {
  const bends = lanes.flatMap((line) => line.map((p) => p[0])).filter((x) => x > -273 && x < 128);
  const xs = [-273, ...new Set(bends.sort((a, b) => a - b)), 128];
  return xs.map((x, i) => {
    const north = point(lanes[0]!, x),
      south = point(lanes[1]!, x);
    return {
      x,
      z: (north + south) / 2,
      half: i === 0 || i === xs.length - 1 ? 0.49 : Math.min(1.32, (south - north - 10.8) / 2),
    };
  });
}

const milk = "#f8f5e9";
function arrows(p: GradedPaving, c: Campus, x: number, z: number, angle: number) {
  c.place(x, z, angle);
  for (const offset of [-3.71, 0, 3.71]) {
    const to = (u: number, v: number): Pair => {
      const a = c.project(u, v + offset);
      return [a.x, a.z];
    };
    p.polygon(
      [
        to(-3, -0.17),
        to(0.25, -0.17),
        to(-0.46, -0.73),
        to(0.31, -0.73),
        to(2.75, 0),
        to(0.31, 0.73),
        to(-0.46, 0.73),
        to(0.25, 0.17),
        to(-3, 0.17),
      ],
      0.012,
      milk,
    );
  }
}

// West of the spiral, the opposing roads split around a triangular
// island. Only the eastbound lane continues towards the footbridge. The
// ramp from Yanwu narrows to two lanes and has a separate merge at -318.2.
function rampPaint(c: Campus, p: GradedPaving) {
  const path = road(560160679);
  const cuts = deckCuts(path);
  for (let i = 1; i < cuts.length; ++i) {
    const [x, z] = path[i - 1]!;
    const [u, v] = path[i]!;
    const yaw = Math.atan2(z - v, u - x);
    const length = cuts[i]!.run;
    const start = i === 1 ? 1.5 : 0;
    const end = i === cuts.length - 1 ? length - 9 : length;
    c.place(x, z, yaw);
    for (const edge of [-3.61, 3.61])
      p.box((start + end) / 2, -0.003, edge, end - start, 0.017, 0.195, milk);
    for (let j = start + 3; j < end - 1.9; j += 8) p.box(j, -0.003, 0, 3.7, 0.017, 0.195, milk);
  }
}

// Photo 190 shows the trunks behind the footbridge, above a low verge.
// The aerials constrain the two planted strips, not individual trees. Keep
// both branches of the shore walk and the base of the spiral unobstructed.
export const windbreak = [
  [-369, 190],
  [-362, 192],
  [-355, 193],
  [-348, 195],
  [-341, 197],
  [-334, 199],
  [-327, 201],
  [-320, 203],
  [-313, 206],
  [-306, 208],
  [-299, 210],
  [-292, 211],
  [-366, 203],
  [-359, 206],
  [-352, 209],
  [-345, 210],
  [-338, 213],
  [-331, 216],
  [-324, 218],
  [-317, 220],
  [-310, 221],
  [-303, 223],
  [-296, 227],
  [-285, 229],
  [-274, 230],
] as const;
function coastalGrove(c: Campus) {
  c.place();
  for (const [i, [x, z]] of windbreak.entries()) {
    if (crossesRoad(x, z, 0, 0.9) || c.game.solid(x, z, 0.82)) continue;
    c.base = terrainHeight(x, z);
    const h = 10.9 + 1.15 * Math.sin(i * 2.7) + 1.1 * Math.cos(i * 1.5);
    const tint = i % 2 ? "#4b6753" : "#395e50";
    c.solid(x, z, 0.46, 0.46, h);
    c.support(x, h * 0.45, z, 0.4, h * 0.9, 0.4, "#665950", 0, post);
    for (let k = 0; k < 6; k++) {
      const a = i + k * 2.4;
      const y = h * (0.51 + k * 0.095);
      const reach = 2.15 - 0.22 * k;
      const dx = reach * Math.sin(a),
        dz = reach * Math.cos(a);
      c.add(
        post,
        x + dx / 2,
        y - 0.96,
        z + dz / 2,
        0.127,
        Math.hypot(reach, 1.92),
        0.127,
        "#645549",
        a,
        0,
        Math.atan2(reach, 1.92),
      );
      for (let j = 0; j < 3; j++)
        c.add(
          canopy,
          x + dx,
          y + 0.35 * j,
          z + dz,
          3.88 - k * 0.15,
          5.2 - k * 0.12,
          1,
          k === 5 ? "#67805c" : tint,
          a + j * 1.047,
          0.24 * Math.sin(a),
          (j - 1) * 0.23,
        );
    }
  }
}

export function huandaoVerge(c: Campus, p: GradedPaving) {
  const base = c.base;
  const mid = divider(),
    trace: Outline = mid.map(({ x, z }) => [x, z]);
  const cuts = deckCuts(trace);
  const edge = (i: number, side: number): Pair => {
    const [x, , z] = cuts[i]!.at(side * mid[i]!.half, 0);
    return [x, z];
  };
  c.place();
  c.base = 0;
  for (let i = 1; i < cuts.length; i++) {
    const a = mid[i - 1]!,
      b = mid[i]!;
    p.quad([edge(i - 1, -1), edge(i - 1, 1), edge(i, 1), edge(i, -1)], 0.13, 0.17, "#c3bdb1");
    p.quad(
      [edge(i - 1, -0.91), edge(i - 1, 0.91), edge(i, 0.91), edge(i, -0.91)],
      0.147,
      0,
      "#748a40",
    );
    const n = Math.ceil(cuts[i]!.run / 1.18);
    const angle = Math.atan2(a.z - b.z, b.x - a.x);
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n;
      const x = a.x + (b.x - a.x) * t,
        z = a.z + (b.z - a.z) * t;
      const half = a.half + (b.half - a.half) * t;
      const y = terrainHeight(x, z);
      const band = Math.floor((x + 273) / 6.55);
      const tint = band % 3 === 1 ? "#823e39" : band % 2 ? "#788934" : "#607e32";
      c.add(round, x, y + 0.31, z, 1.13, 0.34, half * 0.91, tint, angle);
      for (const rot of [0, 1.57])
        c.add(canopy, x, y + 0.43, z, half * 1.85, 0.71, 1, tint, angle + rot);
      if (j % 4 === 0) c.add(flowers, x, y + 0.59, z, 1.22, 0.52, 1, "#c56b56", angle);
    }
  }
  rampPaint(c, p);
  for (const [lane, line] of lanes.entries()) {
    const start = lane === 1 ? -310 : -271;
    const path: Outline = [
      [start, point(line, start)],
      ...line.filter(([x]) => x > start && x < 128),
      [128, point(line, 128)],
    ];
    const cuts = deckCuts(path);
    const cut = (i: number, side: number): Pair => {
      const [x, , z] = cuts[i]!.at(side, 0);
      return [x, z];
    };
    for (let i = 1; i < cuts.length; i++) {
      const [x, z] = path[i - 1]!,
        [u, v] = path[i]!;
      const a = Math.atan2(z - v, u - x),
        len = cuts[i]!.run;
      // With a 12 m carriageway the centre of the outside lane is 3.7 m
      // from the surveyed way. Keep painted edges on the asphalt.
      for (const side of [-5.49, 5.49]) {
        const left = side - 0.11,
          right = side + 0.11;
        p.quad([cut(i - 1, left), cut(i - 1, right), cut(i, right), cut(i, left)], 0.006, 0, milk);
      }
      c.place((x + u) * 0.5, (z + v) * 0.5, a);
      for (const lateral of [-1.85, 1.85]) {
        const n = Math.max(1, Math.round(len / 8.2));
        for (let j = 0; j < n; j++)
          p.box(
            len * ((j + 0.5) / n - 0.5),
            -0.003,
            lateral,
            Math.min(3.8, (len / n) * 0.48),
            0.017,
            0.203,
            milk,
          );
      }
      if (len > 41) {
        const t = lane ? 0.42 : 0.67;
        arrows(p, c, x + (u - x) * t, z + (v - z) * t, a + (lane ? 0 : Math.PI));
      }
    }
  }
  // Curved lamp standards on the seaward verge. End before the bus depot.
  const sea = lanes[1]!;
  for (let x = -239; x < 12; x += 25) {
    const z = point(sea, x),
      yaw = Math.atan2(point(sea, x - 1) - point(sea, x + 1), 2);
    c.place(x, z, yaw);
    const edge = 7.05,
      foot = c.project(0, edge);
    c.base = terrainHeight(foot.x, foot.z);
    c.add(post, 0, 4.28, edge, 0.104, 8.56, 0.104, "#c3c7bf");
    c.add(post, 0, 0.47, edge, 0.164, 0.94, 0.164, "#999d97");
    const bend = [
      [0, 8.5],
      [0.11, 8.91],
      [0.37, 9.24],
      [0.81, 9.42],
      [2.67, 9.64],
    ] as const;
    for (let j = 1; j < bend.length; j++) {
      const [s, h] = bend[j - 1]!,
        [u, v] = bend[j]!;
      c.box(
        0,
        (h + v) / 2,
        edge - (s + u) / 2,
        0.137,
        0.136,
        Math.hypot(u - s, v - h) + 0.025,
        "#c7cdc5",
        0,
        0,
        Math.atan2(v - h, u - s),
      );
    }
    c.box(0, 9.61, edge - 2.69, 0.35, 0.21, 1.07, "#c7cdc5");
    c.box(0, 9.495, edge - 2.7, 0.29, 0.036, 0.89, "#fff6cb");
  }
  coastalGrove(c);
  c.place();
  c.base = base;
}
