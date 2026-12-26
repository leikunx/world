import { BufferGeometry, Float32BufferAttribute } from "three";
import { artsSteps, fan, westRuns } from "../arts-plan";
import { garden, plazaEdge, sides } from "./arc-stone";
import { artsBox } from "./finish";
import { plaza, steel, trim, type Site } from "./frame";

type Point = { x: number; z: number };
type Station = Point & { top: number };
type Section = Station & { mx: number; mz: number };
type Height = (p: Station) => number;
type Faces = { positions: number[]; triangles: number[] };
const faces = (): Faces => ({ positions: [], triangles: [] });
const coping = 0.106;
const railTop = 0.98;
const stone = "#96816e";

function direction(a: Point, b: Point) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  return { x: dx / length, z: dz / length, length };
}

function miters(path: Station[], closed = false): Section[] {
  return path.map((p, i) => {
    const previous = path[i - 1] ?? (closed ? path.at(-1) : undefined);
    const following = path[i + 1] ?? (closed ? path[0] : undefined);
    const before = previous ? direction(previous, p) : direction(p, following!);
    const after = following ? direction(p, following) : before;
    // Intersect the two offset lines. Both spans and both materials meet
    // at this cross-section, including the return onto the rear parapet.
    const denominator = 1 + before.x * after.x + before.z * after.z;
    return {
      ...p,
      mx: -(before.z + after.z) / denominator,
      mz: (before.x + after.x) / denominator,
    };
  });
}

function quad(out: Faces, a: number, b: number, c: number, d: number) {
  out.triangles.push(a, b, c, c, d, a);
}

function sweep(
  out: Faces,
  path: Section[],
  width: number,
  low: Height,
  high: Height,
  edges: readonly number[],
  closed: boolean,
) {
  const half = width / 2;
  const sections = path.map((p) => {
    const left = [p.x - fan.x - half * p.mx, p.z - fan.z - half * p.mz] as const;
    const right = [p.x - fan.x + half * p.mx, p.z - fan.z + half * p.mz] as const;
    return [
      [left[0], low(p), left[1]],
      [right[0], low(p), right[1]],
      [right[0], high(p), right[1]],
      [left[0], high(p), left[1]],
    ];
  });
  for (const edge of edges) {
    const first = out.positions.length / 3;
    for (const section of sections)
      out.positions.push(...section[edge]!, ...section[(edge + 1) % 4]!);
    for (let i = 0; i < path.length - Number(!closed); i++) {
      const a = first + i * 2,
        b = first + ((i + 1) % path.length) * 2;
      quad(out, a, b, b + 1, a + 1);
    }
  }
  if (!closed) {
    // Each face has hard edges across the profile and shared vertices along it.
    for (const [i, section] of [sections[0]!, sections.at(-1)!].entries()) {
      const a = out.positions.length / 3;
      out.positions.push(...section.flat());
      if (i === 0) quad(out, a, a + 1, a + 2, a + 3);
      else quad(out, a + 3, a + 2, a + 1, a);
    }
  }
}

function barriers(
  s: Site,
  path: Section[],
  width: number,
  low: Height,
  high: Height,
  closed = false,
) {
  for (let i = 0; i < path.length - Number(!closed); i++) {
    const a = path[i]!,
      b = path[(i + 1) % path.length]!;
    const d = direction(a, b);
    s.at({ x: a.x, z: a.z, yaw: Math.atan2(-d.z, d.x) });
    const inset = (p: Section) =>
      Math.min(d.length / 2, (Math.abs(p.mx * d.x + p.mz * d.z) * width) / 2);
    const start = inset(a),
      end = inset(b);
    // Player clearance joins the thin corner proxies. Full-depth rectangles
    // begin inside the mitres, where they cannot stick out.
    const levels = Math.max(
      1,
      Math.ceil(Math.max(Math.abs(low(a) - low(b)), Math.abs(high(a) - high(b))) / 0.14),
    );
    const limits = [
      ...new Set([
        start,
        d.length - end,
        ...Array.from({ length: levels + 1 }, (_, j) => (d.length * j) / levels),
      ]),
    ].sort((a, b) => a - b);
    for (let j = 1; j < limits.length; j++) {
      const from = limits[j - 1]!,
        to = limits[j]!;
      if (to - from < 1e-5) continue;
      const x = (from + to) / 2,
        t = x / d.length;
      const depth =
        from < start - 1e-6 || to > d.length - end + 1e-6 ? Math.min(0.046, width) : width;
      s.block(
        x,
        0,
        to - from,
        depth,
        low(a) + (low(b) - low(a)) * t,
        high(a) + (high(b) - high(a)) * t,
      );
    }
  }
}

function posts(s: Site, path: Section[]) {
  s.at(fan);
  const spans = path.slice(1).map((b, i) => direction(path[i]!, b));
  const total = spans.reduce((sum, span) => sum + span.length, 0);
  const count = Math.ceil(total / 1.53);
  let travelled = 0;
  let post = 0;
  for (const [i, d] of spans.entries()) {
    const a = path[i]!,
      b = path[i + 1]!;
    while (post < count && (total * post) / count < travelled + d.length) {
      const u = (total * post) / count - travelled;
      const h = a.top + ((b.top - a.top) * u) / d.length;
      s.box(a.x - fan.x + d.x * u, a.z - fan.z + d.z * u, 0.05, 0.05, h + coping, h + 1.01, steel);
      post++;
    }
    travelled += d.length;
  }
  const end = path.at(-1)!;
  s.box(end.x - fan.x, end.z - fan.z, 0.05, 0.05, end.top + coping, end.top + 1.01, steel);
}

function slopedTop(p: Point) {
  const radius = Math.hypot(p.x - fan.x, p.z - fan.z);
  const progress = (band: (typeof westRuns)[number]) =>
    Math.max(0, Math.min(1, (band.outer - radius) / (band.outer - band.inner)));
  const upper = progress(westRuns[2]);
  const rise =
    (westRuns[0].count * progress(westRuns[0]) + westRuns[2].count * upper) * artsSteps.rise;
  return 0.5 + rise - 0.4 * upper;
}

export function cheeks(s: Site) {
  const saved = s.axes;
  const leftStair = sides[0]!;
  const rightStair = sides[1]!;
  const left = miters([
    ...leftStair.map((p) => ({ ...p, top: slopedTop(p) })),
    ...plazaEdge
      .slice(-3)
      .reverse()
      .map((p) => ({ ...p, top: plaza + 0.1 })),
  ]);
  const right = miters(
    garden.map((p, i) => ({ ...p, top: plaza + (i === garden.length - 2 ? 0.29 : 0) })),
    true,
  );
  const leftRail = left.slice(
    leftStair.findIndex((p) => Math.hypot(p.x - fan.x, p.z - fan.z) <= westRuns[2].outer + 1e-5),
  );
  const rightRail = [right.at(-1)!, ...right.slice(0, rightStair.length)];
  const body = faces(),
    cap = faces(),
    bars = faces(),
    handrail = faces();
  const top: Height = (p) => p.top;
  const crown: Height = (p) => p.top + coping;
  for (const [path, width, bottom, closed] of [
    [left, 0.48, -0.26, false],
    [right, 0.56, -0.21, true],
  ] as const) {
    sweep(body, path, width, () => bottom, top, [0, 1, 3], closed);
    sweep(cap, path, width, top, crown, [1, 2, 3], closed);
    barriers(s, path, width, () => bottom, crown, closed);
  }
  for (const path of [leftRail, rightRail]) {
    for (let j = 0; j < 5; j++) {
      const h = 0.272 + j * 0.171;
      sweep(
        j === 4 ? handrail : bars,
        path,
        0.044,
        (p) => p.top + h,
        (p) => p.top + h + 0.025,
        [0, 1, 2, 3],
        false,
      );
    }
    barriers(s, path, 0.13, crown, (p) => p.top + railTop);
    posts(s, path);
  }
  s.at(fan);
  for (const [part, color, name] of [
    [body, stone, "西院梯墙石身"],
    [cap, trim, "西院梯墙压顶"],
    [bars, "#89908d", "西院护栏横档"],
    [handrail, steel, "西院护栏扶手"],
  ] as const) {
    const shape = new BufferGeometry();
    shape.name = name;
    shape.setAttribute("position", new Float32BufferAttribute(part.positions, 3));
    shape.setIndex(part.triangles);
    shape.computeVertexNormals();
    shape.userData.finish = artsBox.userData.finish;
    s.c.add(shape, 0, 0, 0, 1, 1, 1, color);
  }
  s.at(saved);
}
