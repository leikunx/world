import { afterAll, expect, test } from "bun:test";
import { Scene } from "three";
import { isSaveData } from "../../backend-service/save";
import { Campus } from "../src/pages/home/campus";
import { Game, distance, type Point } from "../src/pages/home/game";
import { artsBuildings } from "../src/pages/home/arts";
import { frame, north, west, type Frame } from "../src/pages/home/arts/frame";
import type { Floor } from "../src/pages/home/walk-surfaces";

// Fixed test points in metres, independent of the runtime wall schedule.
// No relocation, altitude injection or flying between arrival and return.
const g = new Game();
// Blender checks the actual path, including rounded turns and both
// walking frequencies. No trace or file is allocated in ordinary tests.
const traceFile = process.env.WORLD_XMU_ART_TRACE;
const trace = traceFile ? ([] as number[][]) : undefined;
afterAll(async () => {
  if (traceFile && trace) {
    if (!trace.length) throw Error("Empty Arts trace");
    await Bun.write(traceFile, JSON.stringify(trace));
  }
});
const c = new Campus(new Scene(), g, true);
c.sign = () => {};
artsBuildings(c);
const n = (x: number, z: number) => frame(north, x, z);
const w = (x: number, z: number) => frame(west, x, z);
const turn = (p: Point, f: Frame) => {
  const x = p.x - f.x,
    z = p.z - f.z;
  return [x * Math.cos(f.yaw) - z * Math.sin(f.yaw), z * Math.cos(f.yaw) + x * Math.sin(f.yaw)].map(
    (v) => +v.toFixed(3),
  );
};
function note(p: Point) {
  return JSON.stringify({
    N: turn(p, north),
    W: turn(p, west),
    height: g.height,
    level: g.footSupport?.floor,
  });
}
function start(p: Point) {
  g.reset();
  expect(g.walkTo(p, 1.62)).toBe(true);
  expect(distance(g.player, p)).toBeLessThan(0.01);
}
function go(path: Point[], dt = 1 / 60, floor?: Floor) {
  for (const p of path) {
    for (let j = 0; j < 1450 && distance(g.player, p) > 0.092; j++) {
      const y = g.height,
        dx = p.x - g.player.x,
        dz = p.z - g.player.z;
      g.view = Math.atan2(dx, -dz);
      g.tick(dt, 0, Math.min(1, distance(p, g.player) * 3), false, false);
      trace?.push([g.player.x, g.player.z, g.height]);
      if (Math.abs(g.height - y) > 0.246) throw Error("Height jump " + note(g.player));
      if (floor !== undefined && g.footSupport?.floor !== floor)
        throw Error(`Left floor ${floor} at ${note(g.player)}`);
    }
    if (distance(g.player, p) > 0.093)
      throw Error("Stopped " + note(g.player) + " heading for " + note(p));
  }
}
function save(height: number, title?: string) {
  expect(g.height).toBeCloseTo(height, 2);
  const state = JSON.parse(JSON.stringify(g.snapshot()));
  expect(isSaveData(state)).toBe(true);
  if (title) expect(g.walks?.roomAt(g.player.x, g.player.z, g.height)?.hint).toContain(title);
  g.restore(state);
  expect(distance(g.player, state.player)).toBeLessThan(0.001);
  expect(g.height).toBeCloseTo(height, 2);
}
function reverse(path: Point[]) {
  go(path.slice().reverse(), 1 / 30);
}
// Street, two concentric flights, portal and the bend past the rock.
// These waypoints are independent of the stair and doorway mesh generator.
const courtyard = [
  { x: 449.3, z: 406.4 },
  { x: 452.01, z: 398.17 },
  { x: 453.83, z: 392.28 },
  { x: 458.8, z: 388.65 },
  { x: 461, z: 386.98 },
  w(-7.9, 0),
  w(-3.53, 0),
];
const studio = [...courtyard, n(-3.5, -7.5), n(-3.5, -17.5), n(-23.5, -36), n(-23.5, -37.6)];
const wings = [...courtyard, n(-3.5, -7.5), n(41.4, -7.55)];
const toSouth = [
  ...courtyard,
  w(-3.54, 2.48),
  w(-1.55, 4.78),
  w(5.24, 4.77),
  w(5.24, 9.04),
  w(25.2, 9.04),
  w(25.2, 18.97),
  w(29.8, 18.97),
];
const up = (x: number, z: number, depth = 7.72, half = 1.47) => [
  n(x - half, z),
  n(x - half, z - depth),
  n(x + half, z - depth),
  n(x + half, z),
];
const mainStair = [w(29.8, 18.97), w(29.8, 10.34), w(33.24, 10.34), w(33.24, 18.97)];
const stageEntry = [w(30.3, 19.66), w(26, 19.66), w(26, 14.38), w(14, 14.38)];
test("413–414,417–418,420–421 • plaza, A, bridge, F301 and F303, both sixth-floor stairs", () => {
  start(courtyard[0]!);
  go(studio);
  save(22.28);
  const a = up(-17, -37.53),
    b = up(-45, -37.53);
  go([...a, ...a]);
  const art = [n(-23.75, -37.54), n(-23.75, -41.4)];
  go(art);
  save(29.96, "F303");
  reverse(art);
  const room = [n(-38.4, -37.5), n(-38.4, -41.44)];
  go(room);
  save(29.96, "F301");
  reverse(room);
  go([...b, ...b, ...b]);
  save(41.48);
  reverse([...a, ...a, ...a, ...a, ...a]);
  reverse(studio);
  save(17);
});
test("424,429,430 • separate studio and upper sea terraces with save recovery", () => {
  start(studio[0]!);
  go(studio);
  const a = up(16.9, -37.6);
  for (let j = 0; j < 5; j++) go(a);
  const room = [n(0.04, -37.6), n(-0.25, -42.32), n(-0.25, -33.08)];
  go(room.slice(0, 2));
  save(41.48, "油画画室");
  go(room.slice(2));
  save(41.48, "油画");
  reverse(room);
  go(a);
  save(45.32, "小天台");
  for (let j = 0; j < 6; j++) reverse(a);
  reverse(studio);
  save(17);
});
test("419,422–423,425,428 • inner court, two practice wings and the D roof", () => {
  start(wings[0]!);
  go(wings);
  const hall = [n(41.4, -20.44), n(38.694, -20.44)];
  go(hall);
  save(22.28, "小音乐厅");
  reverse(hall);
  const cHall = [n(41.4, -37.58), n(44.15, -37.58), n(44.15, -42.38), n(44.15, -37.58)];
  go(cHall.slice(0, 3));
  save(22.28, "琴房");
  go(cHall.slice(3));
  const toD = [n(53.14, -37.58), n(53.14, -33.5), n(56.59, -33.5)];
  go(toD);
  save(22.28, "琴房");
  go([toD[1]!]);
  const d = [n(53.14, -29.16), n(59.04, -29.16), n(59.04, -25.93), n(53.14, -25.93)];
  for (let i = 0; i < 4; i++) go(d);
  save(37.64, "高墙");
  for (let i = 0; i < 4; i++) reverse(d);
  go([n(53.14, -7.55)]);
  reverse(wings);
  save(17);
});
test("415,426–427 • gallery, auditorium, café, terrace and lower workshop", () => {
  start(toSouth[0]!);
  go(toSouth);
  save(22.28);
  go(mainStair);
  go(stageEntry);
  save(26.72, "舞台");
  reverse(stageEntry);
  const cafe = [w(32.4, 20), w(32.4, 37.5), w(13, 37.5)];
  go(cafe);
  save(26.12, "咖啡厅");
  reverse(cafe);
  go(mainStair);
  const terrace = [w(31.5, 37.45), w(18, 38.8)];
  go(terrace);
  save(29.96, "露台");
  reverse(terrace);
  reverse(mainStair);
  reverse(mainStair);
  reverse(toSouth);
  save(17);
  const low = [
    courtyard[0]!,
    { x: 454, z: 407.35 },
    w(-15, 21.5),
    w(-5, 19.85),
    w(5.3, 19.85),
    w(5.3, 25.2),
  ];
  go(low);
  save(17.086, "雕塑工作室");
  reverse(low);
});

for (const fps of [30, 60]) {
  test(`426 • 103 auditorium aisles, both upper galleries and east terrace door at ${fps} Hz`, () => {
    const dt = 1 / fps;
    start(toSouth[0]!);
    go(toSouth, dt);
    go(mainStair, dt);
    go(stageEntry, dt, 3);
    expect(g.walks?.roomAt(g.player.x, g.player.z, g.height)?.hint).toContain("舞台");
    expect(g.height).toBeCloseTo(26.72, 2);

    // Walk straight into the front row. The player must stop a body radius
    // before the seat backs, while the two aisles remain open.
    go([w(14, 17.15)], dt, 3);
    press(w(14, 19), dt);
    const [, seatStop] = turn(g.player, west);
    expect(seatStop).toBeGreaterThan(17.42);
    expect(seatStop).toBeLessThan(17.66);
    expect(g.height).toBeCloseTo(26.72, 2);
    go([w(14, 17)], dt, 3);

    for (const side of [-1, 1]) {
      const aisle = [
        w(14 + side * 4.35, 17),
        w(14 + side * 4.88, 20.1),
        w(14 + side * 5.99, 23.68),
        w(14 + side * 6.55, 25.68),
        w(14 + side * 6.55, 27.3),
        w(14 + side * 6.28, 29.3),
        w(14 + side * 6.28, 30.4),
      ];
      go(aisle.slice(0, 3), dt);
      expect(g.height).toBeCloseTo(28.34, 2);
      go(aisle.slice(3), dt);
      expect(g.footSupport?.floor).toBe(4);
      expect(g.height).toBeCloseTo(29.96, 2);

      const gallery = [w(14 + side * 9.39, 30.4), w(14 + side * 9.39, 6.25)];
      go(gallery, dt, 4);
      go(gallery.slice().reverse(), dt, 4);

      if (side === 1) {
        const terrace = [
          w(23.39, 28.46),
          w(26, 28.46),
          w(28.56, 28.46),
          w(31.55, 28.46),
          w(31.55, 37.7),
          w(29.2, 38.7),
        ];
        // The east door is clear at z=28.46. Its neighboring wall must
        // still stop a player at z=30.13 on the same upper floor.
        go(terrace.slice(0, 2), dt, 4);
        go([w(26, 30.13)], dt, 4);
        press(w(29.6, 30.13), dt);
        const [wallStop] = turn(g.player, west);
        expect(wallStop).toBeGreaterThan(27.3);
        expect(wallStop).toBeLessThan(27.51);
        expect(g.footSupport?.floor).toBe(4);
        go([w(26, 30.13), ...terrace.slice(1)], dt, 4);
        expect(g.walks?.roomAt(g.player.x, g.player.z, g.height)?.hint).toContain("观海露台");
        go(terrace.slice().reverse(), dt, 4);
        go([gallery[0]!], dt, 4);
      }

      go(aisle.slice(-1), dt, 4);
      go(aisle.slice(2, -1).reverse(), dt);
      expect(g.height).toBeCloseTo(28.34, 2);
      go(aisle.slice(0, 2).reverse(), dt);
      expect(g.height).toBeCloseTo(26.72, 2);
      go([w(14, 17)], dt, 3);
    }

    go(stageEntry.slice().reverse(), dt, 3);
    expect(g.height).toBeCloseTo(26.12, 2);
    go(mainStair.slice().reverse(), dt);
    go(toSouth.slice().reverse(), dt);
    expect(g.height).toBeCloseTo(17, 2);
  });
}

function press(p: Point, dt: number) {
  for (let j = 0; j < 2 / dt; j++) {
    g.view = Math.atan2(p.x - g.player.x, g.player.z - p.z);
    g.tick(dt, 0, 1, false, false);
  }
}

test("417 • meeting rooms and enclosed name bridge", () => {
  start(wings[0]!);
  go(wings.slice(0, -1));
  const steps = up(11, -7.56);
  go([...steps, ...steps]);
  const l = [n(4, -7.55), n(4, -11.63)];
  go(l);
  save(29.96, "A301");
  reverse(l);
  go(steps);
  const r = [n(26, -7.55), n(26, -11.63)];
  go(r);
  save(33.8, "A411");
  reverse(r);
  const across = [n(-1.11, -7.55), n(-1.11, 3.28), w(5, 2.11), w(36.74, 5.08), w(36.74, 19.2)];
  go(across);
  save(33.8);
  reverse(across);
  reverse([...steps, ...steps, ...steps]);
  reverse(wings.slice(0, -1));
  save(17);
});

test("415 • eastbound washroom on left, studio opposite and east exit onto sloping pavement", () => {
  const cross = [w(-12, 19.85), w(0, 19.85), w(6.2, 19.85)];
  const sink = [w(6.2, 19.85), w(6.2, 13.55), w(2.62, 13.55)];
  const room = [w(6.2, 19.85), w(5.3, 19.85), w(5.3, 25.1)];
  const east = [w(6.2, 19.85), w(23, 19.85), w(39, 19.85), w(46, 19.85)];
  start(cross[0]!);
  go(cross);
  save(17);
  go(sink);
  save(17.086, "卫生间");
  reverse(sink);
  go(room);
  save(17.086, "雕塑工作室");
  reverse(room);
  go(east.slice(0, -1));
  save(17);
  // Beyond the eastern opening the surveyed pavement falls to 16.902 m at x=46.
  go(east.slice(-1));
  save(16.902);
  reverse(east);
  reverse(cross);
  save(17);
});

// Survey supplement SIM-20261227.5. Use fixed waypoints and altitudes here,
// not the generated walk surfaces. Repeat with real save/reload at each turn.
const gate = (u: number, v: number) => frame({ x: 458.8, z: 388.65, yaw: -0.546 }, u, v);
const ceac = (x: number, z: number) => frame({ x: 438.5, z: 375.05, yaw: 0.563 }, x, z);
const forecourt = courtyard.slice(0, 3);
const pastGate = [...forecourt, gate(0, 0), gate(1.1, -2.49)];
const upGate = [gate(-4.71, -2.49), gate(-10.6, -2.49), gate(-10.6, -6.42)];
const upperCourt = [n(-17, -8.78), n(-13, -10.76), n(-13, -20.48), n(-8.04, -21.68)];
for (const rate of [30, 60]) {
  test(
    "414-续1–2 • European centre lower and upper gallery doors via the rock stair at " +
      rate +
      " Hz",
    () => {
      const dt = 1 / rate;
      const approach = [
        ...forecourt,
        { x: 452.42, z: 387.91 },
        { x: 447.3, z: 382.5 },
        ceac(1, 6.36),
        ceac(-3.55, 4.75),
      ];
      start(approach[0]!);
      go(approach, dt);
      save(22.28);
      const door = [ceac(-3.55, -3.7)];
      go(door, dt);
      save(22.28, "艺术中心");
      go(approach.slice(-1), dt);
      const foot = [ceac(1, 6.55), ceac(8.16, 6.89), ceac(8.16, 1.13)];
      go(foot, dt);
      save(24.2);
      const balcony = [ceac(-3.55, 1.13)];
      go(balcony, dt);
      save(26.12, "二层");
      go(door, dt);
      save(26.12, "艺术中心");
      go([...approach, ...foot, ...balcony].reverse(), dt);
      save(17);
    },
  );
  test(
    "414-续3–4, 417-续1–2 • through the gate, up the wall, and down A's inner stair at " +
      rate +
      " Hz",
    () => {
      const dt = 1 / rate;
      start(pastGate[0]!);
      go(pastGate, dt);
      save(22.28);
      go(upGate.slice(0, 1), dt);
      save(24.2);
      go(upGate.slice(1), dt);
      save(26.12);
      const a = [n(-18, -7.7), n(-13.8, -5), n(-3.51, -4), n(-3.51, -7.5), n(12.47, -7.56)];
      go(a, dt);
      save(26.12);
      go(up(11, -7.56).reverse(), dt);
      save(22.28);
      go([...courtyard, n(-3.5, -7.5)].reverse(), dt);
      save(17);
    },
  );
  test(
    "418-续4–5, 419-续1–2 • gate to open hillside stair and both runs to E, then descend at " +
      rate +
      " Hz",
    () => {
      const dt = 1 / rate;
      start(pastGate[0]!);
      go([...pastGate, ...upGate, ...upperCourt], dt);
      save(26.12);
      const ridge = [
        n(-8.04, -29.49),
        n(2.97, -29.46),
        n(2.97, -22.32),
        n(16.92, -22.32),
        n(16.92, -27.05),
      ];
      go(ridge, dt);
      save(28.04);
      const landing = [n(6.64, -27.05), n(6.64, -30.33)];
      go(landing, dt);
      save(30.92);
      const top = [n(17.02, -30.33), n(17.02, -37.67)];
      go(top, dt);
      save(33.8, "E 楼");
      for (const segment of [top, landing, ridge, upperCourt, upGate, pastGate])
        go([...segment].reverse(), dt);
      save(17);
    },
  );
}
test("418-续1–3 • crossed between the same two wings above and below the signed bridge", () => {
  start(studio[0]!);
  go(studio);
  save(22.28, "F 楼");
  const f = up(-17, -37.53);
  go([...f, ...f, ...f]);
  save(33.8);
  const middle = [n(-23.5, -37.53), n(-23.5, -36), n(-13.5, -26.75)];
  go(middle, 1 / 60, 5);
  save(33.792, "题名");
  const exit = [n(-3.5, -17.5), n(-3.5, -7.51)];
  go(exit, 1 / 60, 5);
  save(33.8);
  reverse([...middle, ...exit]);
  reverse([...f, ...f, ...f]);
  reverse(studio);
  save(17);
});

for (const rate of [30, 60]) {
  test("417-俯15/16 · A 楼北门三步入院与回坡 " + rate + " Hz", () => {
    const dt = 1 / rate;
    const entry = [...courtyard, n(-3.5, -7.5), n(-3.5, -17.53)];
    start(entry[0]!);
    go(entry, dt);
    save(22.28);
    go([n(-3.5, -19.17)], dt);
    save(21.86);
    go([n(-3.5, -24.46)], dt);
    save(22.28);
    go([n(-3.5, -19.17)], dt);
    save(21.86);
    go([...entry].reverse(), dt);
    save(17);
  });
  test("418/420 · 桥东错层外梯从石台逐层进出并返回 " + rate + " Hz", () => {
    const dt = 1 / rate;
    const path = [...pastGate, ...upGate, ...upperCourt, n(-8.04, -31.93), n(-14.46, -31.93)];
    start(path[0]!);
    go(path, dt);
    save(28.04);
    const levelWay = [n(-14.46, -37.53), n(-13.61, -37.53)];
    go(levelWay, dt);
    save(26.12);
    const loop = [n(-14.46, -37.53), n(-14.46, -31.93), n(-12.72, -31.93), n(-12.72, -37.53)];
    for (let i = 1; i <= 4; i++) {
      go(loop.slice(0, 2), dt);
      save(22.28 + 3.84 * i + 1.92);
      go(loop.slice(2), dt);
      save(22.28 + 3.84 * (i + 1));
    }
    for (let i = 4; i >= 1; i--) {
      go([...loop].reverse(), dt);
      save(22.28 + 3.84 * i);
    }
    go([...path].reverse(), dt);
    save(17);
  });
}

// 414-展厅转角. At the original granite return a slightly wider turn than
// the central route wedged the walker against the end of the noticeboard.
const turnIntoGallery = [
  { x: 461.1214, z: 386.9239 },
  { x: 469.2662, z: 386.1446 },
] as const;
test("414 • preserve shoulder room between the noticeboard and the gallery post", () => {
  const [a, b] = turnIntoGallery;
  const dx = b.x - a.x,
    dz = b.z - a.z,
    length = Math.hypot(dx, dz);
  const blocked = (p: Point) => g.walks!.blocked(p.x, p.z, 22.32, 24.06, 0.34);
  for (const offset of [-0.2, -0.1, 0, 0.1, 0.2]) {
    for (let i = 0; i <= 200; i++) {
      const p = {
        x: a.x + dx * (i / 200) - (dz * offset) / length,
        z: a.z + dz * (i / 200) + (dx * offset) / length,
      };
      expect(blocked(p), JSON.stringify({ offset, ...p })).toBe(false);
    }
  }
  expect(blocked(gate(0, -4.066))).toBe(true);
  expect(blocked(n(-11.63, 0.36))).toBe(true);
});
for (const hz of [30, 60]) {
  test("414 • hold forward past the granite return in both directions at " + hz + " Hz", () => {
    const [a, b] = turnIntoGallery;
    for (const [from, to] of [
      [a, b],
      [b, a],
    ] as const) {
      start(courtyard[0]!);
      go([...courtyard.slice(0, 4), a, from], 1 / hz);
      g.view = Math.atan2(to.x - g.player.x, g.player.z - to.z);
      for (let i = 0; i < 6 * hz && distance(g.player, to) > 0.2; i++) {
        g.tick(1 / hz, 0, 1, false, false);
        expect(g.footSupport?.floor).toBe(2);
      }
      expect(distance(g.player, to)).toBeLessThan(0.21);
    }
  });
}
