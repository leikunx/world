import { expect, test } from "bun:test";
import { Land, decode, Surface } from "../../src/land";
import { Navigation } from "../../src/navigation";
import { plantings } from "../../src/plantings";
import { local, wings } from "../../src/survey";
import southRoads from "../../../../data/survey/residential-streets.json";
import roads from "../../../../data/survey/avenues.json";
import { service, type XZ } from "./dataset";
import { engine } from "./replay";

const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const seeds = [517, 941, 1321, 9299911];
const worlds = seeds.map((seed) => {
  const trees = plantings(land, seed);
  return { seed, trees, nav: new Navigation(land, trees) };
});

// Construct our own quadratic corner samples with de Casteljau's algorithm.
// Axes on the campus plan are engineering regressions only. They never
// replace the actions, limits, scores or grades in the frozen dataset.
function smooth(nodes: number[][]) {
  const result: XZ[] = [nodes[0] as XZ];
  const mid = (a: number[], b: number[], t = 0.5): XZ => [
    a[0]! * (1 - t) + b[0]! * t,
    a[1]! * (1 - t) + b[1]! * t,
  ];
  for (let i = 1; i < nodes.length - 1; i++) {
    const a = nodes[i - 1]!,
      b = nodes[i]!,
      c = nodes[i + 1]!;
    for (let k = 0; k < 24; k++) {
      const t = k / 24;
      result.push(mid(mid(mid(a, b), b, t), mid(b, mid(b, c), t), t));
    }
    result.push(mid(b, c));
  }
  return [...result, nodes.at(-1)! as XZ];
}
function axis(nodes: number[][]) {
  const points = smooth(nodes),
    path: XZ[] = [];
  let next = 0,
    length = 0;
  const samples: { x: number; z: number; dx: number; dz: number }[] = [];
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1]!,
      [xx, zz] = points[i]!;
    const d = Math.hypot(xx - x, zz - z);
    if (d < 0.000001) continue;
    const dx = (xx - x) / d,
      dz = (zz - z) / d;
    while (next < length + d) {
      const p = { x: x + (next - length) * dx, z: z + (next - length) * dz, dx, dz };
      samples.push(p);
      if (next % 8 === 0) path.push([p.x, p.z]);
      next += 0.25;
    }
    length += d;
  }
  if (length % 8 < 2) path.pop();
  path.push(points.at(-1)!);
  return { path, length, samples };
}
const streets = Object.entries(roads).map(([name, r]) => ({ name, ...r, ...axis(r.anchors) }));
test("the gate, sports and science approaches have a 3 m clear strip for all four plantings", () => {
  expect(streets).toHaveLength(16);
  for (const { seed, nav } of worlds)
    for (const { samples, name } of streets) {
      const shared = name === "栖霞路" || name === "凌波路教学段";
      const defects: string[] = [];
      for (const p of samples)
        for (const offset of [-1.5, 0, 1.5]) {
          const x = p.x - offset * p.dz,
            z = p.z + offset * p.dx;
          const type = land.at(x, z),
            y = land.ground(x, z);
          const h = nav.support(x, z, y);
          if (
            h === null ||
            Math.abs(h - y) > 0.04 ||
            y > 0.12 ||
            ![Surface.Plaza, Surface.Kerb, Surface.Asphalt].includes(type) ||
            (!shared && offset === 0 && type !== Surface.Asphalt)
          )
            defects.push([x.toFixed(2), z.toFixed(2), h, type].join("/"));
        }
      expect(defects.slice(0, 5), name + " " + seed).toEqual([]);
    }
}, 30000);
test("the shade rows follow both curved verges and keep setbacks at the major crossings", () => {
  for (const { trees, seed } of worlds) {
    const bins = new Map<number, typeof trees>();
    const bin = (x: number, z: number) => Math.floor(x / 10) + Math.floor(z / 10) * 512;
    for (const t of trees.filter((t) => t.height > 3.5)) {
      const key = bin(t.x, t.z);
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key)!.push(t);
    }
    function shade(x: number, z: number) {
      const k = bin(x, z);
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          if (bins.get(k + i + j * 512)?.some((q) => Math.hypot(x - q.x, z - q.z) < 5.09))
            return true;
      return false;
    }
    for (const { name, samples, width, verge } of streets)
      for (const side of [-1, 1]) {
        const r = side * (width / 2 + verge);
        const row = samples.filter((_, i) => i % 12 === 0);
        const n = row.filter((p) => shade(p.x - r * p.dz, p.z + r * p.dx)).length;
        expect(n / row.length, [name, side, seed].join(" ")).toBeGreaterThan(
          name === "学人路" ? 0.74 : 0.45,
        );
      }
    for (const [x, z] of [
      [-204, 140],
      [195, 140],
      [361, 140],
      [361, -88],
      [620, -88],
      [-204, -103],
      [195, -102],
    ] as const)
      expect(trees.some((t) => t.height > 3.5 && Math.hypot(t.x - x, t.z - z) < 4.74)).toBe(false);
  }
});
test("a real Journey follows all sixteen street axes and returns on the paved surface", async () => {
  const run = await engine(service);
  for (const { name, path, length } of streets)
    for (const seed of seeds) {
      const r = run(
        {
          编号: name,
          轨迹: path,
          走廊半宽米: 1.8,
          到点容差米: 0.46,
          限时秒: Math.ceil(length / 2),
        },
        seed,
      );
      expect(r.ok, [name, seed, r.reason, r.segment].join(" ")).toBe(true);
      expect(r.reverse).toBe(true);
      expect(r.distance).toBeGreaterThan(length * 1.96);
      expect(r.range[1]!).toBeLessThan(0.13);
      expect(
        Object.keys(r.surface).every((k) => [2, 3, 13].includes(+k)),
        name,
      ).toBe(true);
    }
}, 30000);
test("the turning green is continuous, and there is a hard approach from the laboratory annex to the main road", () => {
  let green = 0;
  for (let x = -32; x <= 2; x += 2)
    for (let z = -446; z <= -384; z += 2) if (land.at(x, z) === Surface.Grass) green++;
  expect(green).toBeGreaterThan(390);
  for (const w of worlds) {
    for (const [x, z] of [
      [87, -526],
      [106, -517],
      [121, -522],
      [135, -531],
      [151, -542],
    ] as const) {
      expect(w.nav.support(x, z, 0)).toBe(0);
      expect([Surface.Plaza, Surface.Asphalt]).toContain(land.at(x, z));
    }
    for (const [x, z] of [
      [0, -512],
      [24, -486],
      [-6, -512],
      [-12, -412],
    ] as const)
      expect(land.water(x, z)).toBe(false);
  }
  expect(land.ground(264, -486)).toBeGreaterThan(35);
  expect(land.ground(270, -334)).toBeLessThan(land.ground(264, -420));
});

test("both parts of 021 meet, the two piers block ground travel and the opening underneath is usable", () => {
  const front = wings.find((w) => w.id === "central-dining-1")!;
  const arm = wings.find((w) => w.id === "central-dining-b-1")!;
  expect(arm.yaw).toBeCloseTo(front.yaw - Math.PI / 2, 5);
  const at = local(front, 23.72, -0.5);
  expect(arm.x).toBeCloseTo(at.x, 5);
  expect(arm.z).toBeCloseTo(at.z, 5);
  expect(23.72 - arm.d / 2).toBeLessThan(front.w / 2);
  expect(front.levels).toBe(2);
  for (const { nav } of worlds) {
    for (const dx of [-3.43, 0, 3.43]) {
      const p = local(front, 8.06 + dx, 19.48);
      expect(nav.support(p.x, p.z, 0)).toBe(dx === 0 ? 0 : null);
      expect(nav.cameraClear(p.x, 4.3, p.z)).toBe(false);
    }
    for (let z = 17.6; z <= 24; z += 0.1) {
      const p = local(front, 8.06, z);
      expect(nav.support(p.x, p.z, 0), String(z)).toBe(0);
    }
  }
});

// P 35–41, EW86. Exercise the bent alignments independently of the old
// 086/087 endpoints. Passing these regressions cannot pass either action.
test("the two southern streets are walkable in both directions between the housing courts", async () => {
  const run = await engine(service);
  const streets = southRoads.slice(1);
  expect(streets).toHaveLength(2);
  for (const road of streets) {
    const { samples, path, length } = axis(road.anchors);
    for (const { seed, trees } of worlds) {
      const record = run(
        {
          编号: road.name,
          轨迹: path,
          走廊半宽米: 1.8,
          到点容差米: 0.41,
          限时秒: Math.ceil(length / 2),
        },
        seed,
      );
      const msg = road.name + " " + seed;
      expect(record.reason, msg).toBe("");
      expect(record.ok, msg).toBe(true);
      expect(record.reverse, msg).toBe(true);
      expect(record.distance, msg).toBeGreaterThan(1.96 * length);
      expect(Object.keys(record.surface).map(Number), msg).toEqual([Surface.Asphalt]);
      const tall = trees.filter(
        (t) => t.height >= 5 && t.x < -291 && t.x > -768 && t.z >= -222 && t.z < 146,
      );
      for (const side of [-1, 1]) {
        const edge = side * (road.width / 2 + 3.6);
        const checks = samples.filter((_, i) => i % 12 === 0);
        const hits = checks.filter((p) =>
          tall.some((t) => {
            const dx = t.x - (p.x - p.dz * edge),
              dz = t.z - (p.z + p.dx * edge);
            return dx * dx + dz * dz < 25;
          }),
        );
        expect(hits.length / checks.length, msg + " " + side).toBeGreaterThan(
          side < 0 ? 0.68 : 0.57,
        );
      }
    }
  }
}, 30000);

// The dormitory segment and both approaches need to meet without an
// intermediate reset. Follow the continuous route in ZSH-3150…5710.
// The existing 064, 086 and 088 traces stay separate from this regression.
test("the long turn from Ziqiang to the tunnel, dining hall and track has an unbroken return", async () => {
  const run = await engine(service);
  const { streets } = await import("../../../../data/survey/foothills.json").then((m) => m.default);
  const path: XZ[] = [];
  let length = 0;
  for (const [road, reverse] of [
    [streets.隧道接自强大道, true],
    [streets.校区隧道, true],
    [streets.南光路接隧道, true],
    [southRoads[1]!, false],
  ] as const) {
    const piece = axis(road.anchors);
    const points = reverse ? piece.path.reverse() : piece.path;
    if (path.length) expect(points.shift()).toEqual(path.at(-1)!);
    path.push(...points);
    length += piece.length;
  }
  for (const seed of seeds) {
    const result = run(
      {
        编号: "自强大道经隧道至南区食堂",
        轨迹: path,
        限时秒: Math.ceil(length / 2),
        到点容差米: 0.41,
        走廊半宽米: 1.8,
      },
      seed,
    );
    const message = seed + " " + result.segment + " " + result.reason;
    expect(result.ok, message).toBe(true);
    expect(result.reverse, message).toBe(true);
    expect(result.distance, message).toBeGreaterThan(1.96 * length);
    expect(result.range[1]!, message).toBeLessThan(0.08);
    expect(result.contacts, message).toBe(0);
    expect(Object.keys(result.surface).map(Number), message).toEqual([Surface.Asphalt]);
  }
}, 30000);
