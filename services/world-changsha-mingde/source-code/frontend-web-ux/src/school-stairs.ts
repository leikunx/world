import type { Builder } from "./kit";
import { flight, levelY, storey, wall, type School } from "./school-plan";
import { casement } from "./school-windows";

const iron = 0x434947,
  wood = 0xa36a34,
  tread = 0xded9cc,
  shadow = 0x70655a;
export function staircase(b: Builder, p: School) {
  const { stair: s, back, n } = p;
  const { count, riser, tread: run, nose, rail, gap } = flight;
  const span = s.b - s.a,
    width = (span - gap) / 2;
  const end = back + wall / 2;
  // Daylight at the turn. The window sill is at landing height plus 90 cm.
  b.box(0xb4664d, s.x, 0, end, span, levelY(0) + storey / 2 + 0.88, wall, 0, "brick");
  for (let k = 0; k < n - 1; k++) {
    const base = levelY(k),
      half = base + storey / 2;
    const landing = (s.turn + back) / 2;
    b.box(0xfffcf1, s.x, half - 0.21, landing, span, 0.18, back - s.turn);
    b.box(tread, s.x, half - 0.03, landing, span, 0.03, back - s.turn, 0, "gallery");
    const sill = half + 0.88,
      height = 2.08;
    b.box(0xe6e2d7, s.x, sill - 0.09, end, span, 0.108, 0.39);
    casement(b, s.x, sill, end, span - 0.52, height, 4, k);
    for (const side of [-1, 1])
      b.box(0xb4664d, s.x + side * (span / 2 - 0.13), sill, end, 0.26, height, wall, 0, "brick");
    const cap = k === n - 2 ? levelY(n) : sill + storey;
    b.box(0xb4664d, s.x, sill + height, end, span, cap - sill - height, wall, 0, "brick");
    b.box(0xf5f1e6, s.x, half - 0.4, landing, 0.87, 0.11, 0.19, 0, "lantern");
    for (const side of [-1, 1]) {
      const x = s.x + (side * (width + gap)) / 2,
        z0 = side === -1 ? s.start : s.turn;
      const y0 = side === -1 ? base : half;
      const dir = -side;
      const z1 = z0 + dir * run * count;
      const length = Math.hypot(z1 - z0, storey / 2);
      // Continuous sloping soffit under real individual risers. There is
      // no floor plate spanning the void above a climber's head.
      b.add(
        "block",
        0xe4e1d6,
        x,
        y0 + storey / 4 - 0.185,
        (z0 + z1) / 2,
        width,
        0.19,
        length,
        0,
        "plain",
        -dir * Math.atan2(storey / 2, run * count),
      );
      for (let i = 0; i < count; i++) {
        const y = y0 + (i + 1) * riser,
          z = z0 + dir * i * run;
        b.box(0xbeb8ac, x, y - riser - 0.089, z + (dir * run) / 2, width, riser + 0.058, run);
        b.box(
          tread,
          x,
          y - 0.036,
          z + dir * ((run - nose) / 2),
          width + 0.005,
          0.036,
          run + nose,
          0,
          "gallery",
        );
        b.box(shadow, x, y - 0.002, z + dir * 0.023, width - 0.085, 0.004, 0.036);
        if (!b.low && i % 3 === 0)
          b.box(0xe1cb8e, x, y - 0.031, z - dir * 0.028, width - 0.08, 0.016, 0.004);
      }
      const post = s.x + side * (gap / 2 + 0.047);
      for (const offset of [rail, rail - 0.13, 0.17]) {
        const top = offset === rail;
        b.beam(
          "block",
          top ? wood : iron,
          [post, y0 + offset + riser * 0.5, z0],
          [post, y0 + offset + riser * 0.5 + storey / 2, z1],
          top ? 0.071 : 0.034,
          top ? 0.088 : 0.034,
        );
      }
      for (let i = 0; i < count; i++) {
        const z = z0 + dir * (i + 0.5) * run;
        const width = i % 5 === 0 ? 0.051 : 0.025;
        b.box(iron, post, y0 + (i + 1) * riser, z, width, rail, width);
      }
      const hand = x + side * (width / 2 - 0.093);
      b.beam(
        "block",
        wood,
        [hand, y0 + rail, z0],
        [hand, y0 + rail + storey / 2, z1],
        0.063,
        0.063,
      );
      for (let i = 0; i < count; i += 5)
        b.box(
          iron,
          hand + side * 0.04,
          y0 + rail - 0.08 + (i + 0.5) * riser,
          z0 + dir * (i + 0.5) * run,
          0.127,
          0.081,
          0.032,
        );
    }
    b.box(wood, s.x, half + rail + 0.044, s.turn, gap + 0.15, 0.074, 0.077);
  }
  // At the bottom there is no descending flight. At the top, enclose the
  // unused half with a guard rather than an unprotected drop.
  b.box(0xe0ddd2, (s.x + s.b) / 2, levelY(0), s.start, s.b - s.x, 3.32, 0.117);
  b.box(0xb8b4a8, (s.x + s.b) / 2, levelY(0), s.start - 0.063, s.b - s.x, 0.91, 0.026, 0, "stone");
  const top = levelY(n - 1);
  b.box(0xb4674d, (s.x + s.a) / 2, top, s.start, s.x - s.a, 0.86, 0.14, 0, "brick");
  b.box(wood, (s.x + s.a) / 2, top + 0.875, s.start, s.x - s.a, 0.081, 0.178);
  b.box(iron, s.x, top - 0.09, s.start, 0.104, 1.06, 0.118);
}
