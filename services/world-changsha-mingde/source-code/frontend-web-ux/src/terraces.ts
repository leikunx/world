import { laterBend, originalPlan, revisedGround } from "./edition";
import {
  excavation as basin,
  deckTop,
  drop,
  eachEdge,
  flights,
  gateV,
  lengthOf,
  midpoint,
  pitchY,
  southLandingEnd,
  southLandingStart,
  southShortFlight,
  southShortStart,
  stairs,
  stairInner,
  stairOuter,
  stairTreadOverhang,
} from "./field-plan";
import { offset, track, type Frame } from "./fixtures";
import { type Builder, facade } from "./kit";
import { inscription } from "./materials";
import { seeded, type Point } from "./site";

type ParapetPoint = [v: number, y: number];

function stoneParapet(b: Builder, frame: Frame, outline: ParapetPoint[]) {
  outline.sort(([v], [w]) => v - w);
  const f = facade(b, ...frame);
  const stone = 0xc2c3be,
    cap = 0xd4d5cf;
  function post(v: number, y: number) {
    f("block", cap, 0, y + 0.18, v, 0.22, 0.77, 0.16, "stone");
  }
  for (let i = 1; i < outline.length; i++) {
    const [v1, y1] = outline[i - 1]!,
      [v2, y2] = outline[i]!;
    const span = v2 - v1;
    const tilt = Math.atan2(y1 - y2, span);
    const cos = Math.cos(tilt);
    function strip(
      from: number,
      to: number,
      rise: number,
      height: number,
      width: number,
      tint: number,
      inset = 0,
    ) {
      const t = (from + to) / 2;
      const [x, z] = offset(frame, 0, v1 + t * span);
      const h = height * cos;
      const y = y1 + t * (y2 - y1) + rise + (height - h) / 2;
      b.add(
        "block",
        tint,
        x,
        y,
        z,
        width,
        h,
        (span * (to - from)) / cos - inset * 2,
        frame[2],
        "stone",
        tilt,
      );
    }
    strip(0, 1, -0.07, 0.3, 0.21, stone);
    strip(0, 1, 0.8, 0.085, 0.22, cap);
    const panels = Math.ceil(span / 1.35);
    for (let j = 0; j < panels; j++) {
      const t = j / panels;
      post(v1 + t * span, y1 + t * (y2 - y1));
      strip(t, (j + 1) / panels, 0.28, 0.48, 0.17, stone, 0.045);
    }
  }
  post(...outline.at(-1)!);
}

// A continuous stone retaining wall behind both flights. Its caps stop at
// every opening. The lower promenade keeps the same height around the bend.
export function terraces(b: Builder) {
  const f = facade(b, ...track),
    grey = 0xb4b4a9,
    cap = 0xd7d7cb,
    rail = 0x8d958c;
  const xs = basin.map((p) => p[0]),
    zs = basin.map((p) => p[1]);
  const u = Math.min(...xs),
    v = Math.min(...zs),
    w = Math.max(...xs) - u,
    d = Math.max(...zs) - v;
  b.add(
    "fieldBase",
    originalPlan ? 0xc58071 : 0x317e66,
    u + w / 2,
    -drop - 0.01,
    v + d / 2,
    w,
    deckTop + 0.004,
    d,
    0,
    "path",
  );
  function beam(
    a: Point,
    y1: number,
    c: Point,
    y2: number,
    width: number,
    tint: number,
    depth = width,
  ) {
    const [x, z] = offset(track, ...a),
      [x1, z1] = offset(track, ...c);
    b.beam("block", tint, [x, y1, z], [x1, y2, z1], width, depth);
  }
  const rand = seeded(470178193);
  eachEdge((a, c, kind) => {
    if (kind !== "rim") return;
    const start = offset(track, ...a),
      end = offset(track, ...c);
    const x = (start[0] + end[0]) / 2,
      z = (start[1] + end[1]) / 2;
    const dx = end[0] - start[0],
      dz = end[1] - start[1],
      span = Math.hypot(dx, dz);
    const yaw = -Math.atan2(dz, dx),
      wall = facade(b, x, z, yaw);
    // Local +Z points towards the runner. The thin light cap is set proud.
    wall("block", 0x858579, 0, -drop - 0.18, 0, span + 0.02, drop + 0.22, 0.34, "stone");
    const count = Math.ceil(span / 2.85);
    const dense = a[0] === 49 && c[0] === 49;
    if (!b.low && dense) {
      const palette = [0x9c9d8e, 0xa9a89b, 0xb0ae9c, 0x969788, 0x9da094, 0xaaa69c];
      for (let i = 0; i < 6; i++) {
        let s = -span / 2;
        while (s < span / 2 - 0.06) {
          let len = 0.65 + rand() * 1.28;
          if (s + len > span / 2 - 0.41) len = span / 2 - s;
          wall(
            "block",
            palette[Math.floor(rand() * palette.length)]!,
            s + len / 2,
            pitchY + i * 0.455,
            0.155,
            len - 0.022,
            0.433,
            0.084 + rand() * 0.053,
            "stone",
          );
          s += len;
        }
      }
    }
    wall("block", grey, 0, -0.16, 0, span + 0.025, 0.31, 0.51, "stone");
    wall("block", cap, 0, 0.15, 0, span + 0.04, 0.14, 0.57, "stone");
    for (let i = 0; i <= count; i++) {
      const k = (i / count - 0.5) * span;
      wall("pillar", cap, k, 0.29, 0, 0.17, 0.93, 0.17);
      wall("block", 0xe6e6dc, k, 1.22, 0, 0.21, 0.074, 0.21);
    }
    for (const y of [0.54, 0.83, 1.12]) wall("block", rail, 0, y, 0, span, 0.065, 0.066);
  });
  const depth = stairOuter - stairInner;
  const landingV = (southLandingStart + southLandingEnd) / 2;
  const landingLength = southLandingEnd - southLandingStart;
  f("block", grey, midpoint, -drop, landingV, depth, drop + 0.06, landingLength, "stone");
  f("block", cap, midpoint, 0.06, landingV, depth + 0.03, deckTop - 0.06, landingLength, "path");
  if (!laterBend) {
    f("block", cap, stairInner, 0.1, gateV, 0.25, 0.22, landingLength);
    for (let i = -2; i <= 2; i++)
      f("pillar", cap, stairInner, 0.32, gateV + (i * landingLength) / 4, 0.17, 0.96, 0.17);
    for (const y of [0.5, 0.8, 1.11])
      f("block", cap, stairInner, y, gateV, 0.096, 0.093, landingLength);
  }
  const face = facade(b, ...offset(track, stairInner, gateV), track[2] - Math.PI / 2);
  face("block", 0x777767, -1.42, pitchY, 0.025, 1.13, 2.31, 0.13, "stone");
  face("block", 0x616959, -1.42, pitchY + 0.05, 0.104, 0.93, 2.16, 0.07);
  for (let i = 0; i < 7; i++)
    face("block", 0x454d47, -1.42, -2.52 + i * 0.067, 0.144, 0.72, 0.038, 0.03);
  face("block", 0xd5d4c2, -1.77, -1.86, 0.16, 0.06, 0.23, 0.074);
  face("block", 0x85867a, 0.56, -2.21, 0.021, 1.94, 1.43, 0.108, "stone");
  face("block", 0x506469, 0.56, -2.1, 0.104, 1.7, 1.22, 0.05, "glass");
  for (let i = -3; i <= 3; i++)
    face("block", cap, 0.56 + i * 0.251, -2.11, 0.143, 0.033, 1.23, 0.055);
  face("block", cap, 0.56, -2.21, 0.12, 2.06, 0.14, 0.25);
  const parapet: ParapetPoint[] = [];
  for (const ramp of flights) {
    const list = stairs(ramp);
    const { width, dx, dz } = ramp;
    const angle = dx ? Math.PI / 2 : 0;
    const stoneSide = laterBend && dz !== 0;
    const westRun = revisedGround && ramp === southShortFlight;
    if (stoneSide) {
      const rest = list.find(({ len }) => len > ramp.tread);
      parapet.push([ramp.v, deckTop]);
      if (rest) {
        const half = (dz * rest.len) / 2;
        parapet.push([rest.v + half, rest.y], [rest.v - half, rest.y]);
      }
      // Put the newel on the last tread so the lower approach stays open.
      parapet.push([ramp.v - dz * (lengthOf(ramp) - 0.09), pitchY]);
    }
    for (const { u, v, len, y } of list) {
      const cut = len > 0.5;
      f("block", cut ? 0xbdbdb1 : grey, u, -drop, v, width, y + drop - 0.045, len, "stone", angle);
      f(
        "block",
        cut ? 0xd7d5c7 : 0xcbccc3,
        u,
        y - 0.045,
        v,
        width + 2 * stairTreadOverhang,
        0.045,
        len,
        "path",
        angle,
      );
      if (!b.low || cut)
        f(
          "block",
          0x797f79,
          u - dx * (len / 2 - 0.045),
          y + 0.001,
          v - dz * (len / 2 - 0.045),
          width - 0.05,
          0.003,
          0.021,
          "stone",
          angle,
        );
    }
    for (const sign of [-1, 1]) {
      const close = dz * sign > 0;
      const stone = westRun || (stoneSide && !close);
      let prev: { point: Point; y: number } | undefined;
      let lastPost = -10;
      const total = lengthOf(ramp);
      const cheek = stone ? 0.08 : close ? 0.29 : 0.16;
      for (const { u, v, len, y } of list) {
        const inset = westRun ? 0 : close ? 0.25 : 0.06;
        const cx = u + sign * dz * (width / 2 - inset),
          cz = v - sign * dx * (width / 2 - inset);
        f("block", grey, cx, -drop, cz, 0.19, drop + y + cheek, len, "stone", angle);
        if (stone) continue;
        const dist = (ramp.u - u) * dx + (ramp.v - v) * dz;
        for (const shift of len > 0.5 ? [len / 2 - 0.04, -len / 2 + 0.04] : [0]) {
          const point: Point = [cx + shift * dx, cz + shift * dz];
          if (prev) {
            beam(prev.point, prev.y + 0.982, point, y + 0.982, 0.064, rail);
            if (!b.low) beam(prev.point, prev.y + 0.584, point, y + 0.584, 0.037, rail);
          }
          if (dist - shift - lastPost > 0.89 || dist > total - 0.22) {
            f("pillar", rail, point[0], y + 0.07, point[1], 0.059, 0.93, 0.059);
            lastPost = dist - shift;
          }
          prev = { point, y };
        }
      }
    }
  }
  if (revisedGround) {
    parapet.push([southShortStart, deckTop]);
    const foot = stairInner - lengthOf(southShortFlight) + 0.09;
    stoneParapet(
      b,
      [...offset(track, 0, southShortStart), track[2] + Math.PI / 2],
      [
        [foot, pitchY],
        [stairInner, deckTop],
      ],
    );
    stoneParapet(
      b,
      [...offset(track, 0, southLandingEnd), track[2] + Math.PI / 2],
      [
        [foot, pitchY],
        [stairInner, deckTop],
        [stairOuter, deckTop],
      ],
    );
  }
  if (laterBend) stoneParapet(b, [...offset(track, stairInner, 0), track[2]], parapet);
  // A small noticeboard faces the field under the longer flight.
  const board = facade(b, ...offset(track, stairInner - 0.04, gateV - 4.4), track[2] - Math.PI / 2);
  board("block", 0x63706b, 0, -2.59, 0, 3.8, 1.16, 0.16);
  board(
    "block",
    0xffffff,
    0,
    -2.51,
    0.088,
    3.63,
    0.99,
    0.04,
    inscription("体 育 园 地", "#99463a", "#e8dfc9"),
  );
  for (const side of [-1, 1]) board("pillar", 0x5b6460, side * 1.65, pitchY, 0, 0.08, 0.31, 0.08);
}
